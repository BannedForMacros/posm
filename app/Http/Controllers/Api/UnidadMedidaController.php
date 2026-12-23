<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Support\UnidadSunat;
use Illuminate\Database\Query\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * Unidades de medida: las del sistema (ruc NULL, solo lectura) + las propias de la empresa activa.
 */
class UnidadMedidaController extends Controller
{
    /** Unidades que puede usar la empresa: sistema + propias. */
    public static function visibles(?string $ruc): Builder
    {
        return DB::table('unidadmedida')->where(fn ($q) => $q->whereNull('ruc')->orWhere('ruc', $ruc));
    }

    // GET /api/unidades-medida  (?todas=1 incluye las desactivadas, para el mantenedor)
    public function index(Request $request): JsonResponse
    {
        $ruc = $request->user()->ruc;
        $query = self::visibles($ruc);
        if (! $request->boolean('todas')) {
            $query->where(fn ($q) => $q->whereNull('estado')->orWhere('estado', true));
        }

        $unidades = $query->orderByRaw('CASE WHEN ruc IS NULL THEN 0 ELSE 1 END')->orderBy('codunidad')
            ->get(['codunidad', 'unidad', 'siglasunat', 'siglaunidadDMK as abreviatura', 'ruc', 'estado']);

        $enUso = $this->conteoArticulos($ruc);

        return response()->json($unidades->map(fn ($u) => [
            'codunidad' => (int) $u->codunidad,
            'unidad' => $u->unidad,
            'siglasunat' => $u->siglasunat,
            'abreviatura' => $u->abreviatura,
            'propia' => $u->ruc !== null,
            'estado' => $u->estado === null ? true : (bool) $u->estado,
            'articulos' => (int) ($enUso[$u->codunidad] ?? 0),
        ])->values());
    }

    // POST /api/unidades-medida
    public function store(Request $request): JsonResponse
    {
        $ruc = $request->user()->ruc;
        $datos = $this->validar($request, $ruc);

        $id = DB::table('unidadmedida')->insertGetId([
            'unidad' => $datos['unidad'],
            'siglasunat' => $datos['siglasunat'],
            'siglaunidadDMK' => $datos['abreviatura'],
            'cantidad' => 1,
            'fecha' => now()->format('Y-m-d'),
            'usuario' => mb_substr((string) $request->user()->name, 0, 30),
            'ruc' => $ruc,
            'estado' => true,
        ], 'codunidad');

        return response()->json(['message' => 'Unidad de medida creada', 'data' => ['codunidad' => (int) $id]], 201);
    }

    // PUT /api/unidades-medida/{codunidad}
    public function update(Request $request, $codunidad): JsonResponse
    {
        $ruc = $request->user()->ruc;
        $unidad = $this->propia($codunidad, $ruc);
        if (! $unidad) {
            return $this->noEditable($codunidad, $ruc);
        }

        $datos = $this->validar($request, $ruc, (int) $unidad->codunidad);
        $cambios = [
            'unidad' => $datos['unidad'],
            'siglasunat' => $datos['siglasunat'],
            'siglaunidadDMK' => $datos['abreviatura'],
        ];
        if ($request->has('estado')) {
            $cambios['estado'] = $request->boolean('estado');
        }
        DB::table('unidadmedida')->where('codunidad', $unidad->codunidad)->update($cambios);

        return response()->json(['message' => 'Unidad de medida actualizada']);
    }

    // DELETE /api/unidades-medida/{codunidad}
    public function destroy(Request $request, $codunidad): JsonResponse
    {
        $ruc = $request->user()->ruc;
        $unidad = $this->propia($codunidad, $ruc);
        if (! $unidad) {
            return $this->noEditable($codunidad, $ruc);
        }

        $articulos = DB::table('articulos')->where('ruc', $ruc)->where('codunidad', $unidad->codunidad)->count();
        $precios = DB::table('preciosunidadm as p')
            ->join('lista_precios as l', 'l.id', '=', 'p.lista_precios_id')
            ->where('l.ruc', $ruc)->where('p.codunidad', $unidad->codunidad)->count();
        if ($articulos > 0 || $precios > 0) {
            return response()->json([
                'message' => $articulos > 0
                    ? "No se puede eliminar: ".($articulos === 1 ? 'la usa un artículo. Cámbiale' : "la usan {$articulos} artículos. Cámbiales")." la unidad o desactívala."
                    : 'No se puede eliminar: la usan precios de una lista. Desactívala en su lugar.',
            ], 422);
        }

        DB::table('unidadmedida')->where('codunidad', $unidad->codunidad)->delete();

        return response()->json(['message' => 'Unidad de medida eliminada']);
    }

    // ------------------------------------------------------------------------

    private function validar(Request $request, ?string $ruc, ?int $ignorar = null): array
    {
        $request->merge([
            'unidad' => mb_strtolower(trim(preg_replace('/\s+/u', ' ', (string) $request->unidad))),
            'siglasunat' => strtoupper(trim((string) $request->siglasunat)),
            'abreviatura' => trim((string) $request->abreviatura) ?: null,
        ]);

        $validator = validator($request->all(), [
            'unidad' => ['required', 'string', 'min:2', 'max:100'],
            'siglasunat' => ['required', Rule::in(array_keys(UnidadSunat::CODIGOS))],
            'abreviatura' => ['nullable', 'string', 'max:10'],
            'estado' => ['sometimes', 'boolean'],
        ], [
            'unidad.required' => 'Escribe el nombre de la unidad.',
            'unidad.min' => 'El nombre debe tener al menos 2 caracteres.',
            'unidad.max' => 'El nombre no puede superar 100 caracteres.',
            'siglasunat.required' => 'Elige el código SUNAT.',
            'siglasunat.in' => 'El código no está en el catálogo N.° 03 de SUNAT.',
            'abreviatura.max' => 'La abreviatura no puede superar 10 caracteres.',
        ]);

        $validator->after(function (Validator $v) use ($request, $ruc, $ignorar) {
            if ($v->errors()->has('unidad')) {
                return;
            }
            $repetida = self::visibles($ruc)
                ->whereRaw('LOWER(unidad) = ?', [$request->unidad])
                ->when($ignorar, fn ($q) => $q->where('codunidad', '<>', $ignorar))
                ->exists();
            if ($repetida) {
                $v->errors()->add('unidad', "Ya existe la unidad \"{$request->unidad}\".");
            }
        });

        return $validator->validate();
    }

    private function propia($codunidad, ?string $ruc): ?object
    {
        if (! ctype_digit((string) $codunidad)) {
            return null;
        }

        return DB::table('unidadmedida')->where('codunidad', (int) $codunidad)->where('ruc', $ruc)->first();
    }

    private function noEditable($codunidad, ?string $ruc): JsonResponse
    {
        $esSistema = ctype_digit((string) $codunidad)
            && DB::table('unidadmedida')->where('codunidad', (int) $codunidad)->whereNull('ruc')->exists();

        return $esSistema
            ? response()->json(['message' => 'Las unidades del sistema no se pueden modificar. Crea una propia.'], 403)
            : response()->json(['message' => 'Unidad de medida no encontrada.'], 404);
    }

    /** codunidad => cantidad de artículos activos de la empresa que la usan. */
    private function conteoArticulos(?string $ruc): array
    {
        return DB::table('articulos')->where('ruc', $ruc)->where('estado', 1)
            ->selectRaw('codunidad, COUNT(*) as total')->groupBy('codunidad')
            ->pluck('total', 'codunidad')->all();
    }
}
