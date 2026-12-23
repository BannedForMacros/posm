<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Promocion;
use App\Services\CatalogoVenta;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/** Promociones de la empresa. Solo quien administra. El POS usa Promocion::vigentesDe(). */
class PromocionController extends Controller
{
    private const DIAS = [1 => 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

    // GET /api/promociones
    public function index(Request $request): JsonResponse
    {
        $ruc = $this->rucAdministrado($request);
        $promociones = Promocion::where('ruc', $ruc)->orderByDesc('id')->get();

        return response()->json([
            'promociones' => $this->formatear($promociones, $ruc),
            'familias' => DB::table('familia')->where('ruc', $ruc)->whereRaw('LENGTH(codfamilia) = 3')->orderBy('familia')
                ->get(['codfamilia', 'familia as nombre'])->map(fn ($f) => ['codfamilia' => $f->codfamilia, 'nombre' => trim((string) $f->nombre)]),
            'hoy' => now()->format('Y-m-d'),
        ]);
    }

    // POST /api/promociones
    public function store(Request $request): JsonResponse
    {
        $ruc = $this->rucAdministrado($request);
        $promocion = Promocion::create([...$this->validar($request, $ruc), 'ruc' => $ruc]);

        return response()->json(['message' => 'Promoción creada', 'promocion' => $this->formatear(collect([$promocion->fresh()]), $ruc)->first()], 201);
    }

    // PUT /api/promociones/{id}
    public function update(Request $request, int $id): JsonResponse
    {
        $ruc = $this->rucAdministrado($request);
        $promocion = Promocion::where('ruc', $ruc)->findOrFail($id);
        $promocion->update($this->validar($request, $ruc));

        return response()->json(['message' => 'Promoción actualizada', 'promocion' => $this->formatear(collect([$promocion->fresh()]), $ruc)->first()]);
    }

    // PATCH /api/promociones/{id}/activa  { activa }
    public function activar(Request $request, int $id): JsonResponse
    {
        $ruc = $this->rucAdministrado($request);
        $promocion = Promocion::where('ruc', $ruc)->findOrFail($id);
        $promocion->update($request->validate(['activa' => 'required|boolean']));

        return response()->json([
            'message' => $promocion->activa ? 'Promoción reanudada' : 'Promoción pausada',
            'promocion' => $this->formatear(collect([$promocion->fresh()]), $ruc)->first(),
        ]);
    }

    // DELETE /api/promociones/{id} — las ventas ya hechas guardan su descuento y el nombre.
    public function destroy(Request $request, int $id): JsonResponse
    {
        Promocion::where('ruc', $this->rucAdministrado($request))->findOrFail($id)->delete();

        return response()->json(['message' => 'Promoción eliminada']);
    }

    /** GET /api/promociones/articulos?buscar= — hasta 20 artículos activos; no carga el catálogo entero. */
    public function articulos(Request $request): JsonResponse
    {
        $ruc = $this->rucAdministrado($request);
        $request->validate(['buscar' => 'nullable|string|max:100']);
        $texto = $this->sinTildes(mb_strtolower(trim((string) $request->query('buscar'))));
        if ($texto === '') {
            return response()->json([]);
        }

        $columna = fn (string $c) => $this->sinTildesSql("LOWER(COALESCE({$c}, ''))");
        $consulta = DB::table('articulos')->where('ruc', $ruc)->where('estado', 1);
        foreach (array_slice(preg_split('/\s+/u', $texto), 0, 6) as $palabra) {
            $patron = '%'.addcslashes($palabra, '%_\\').'%';
            $consulta->where(fn ($q) => $q->whereRaw($columna('nombrearticulo')." LIKE ? ESCAPE '\\'", [$patron])
                ->orWhereRaw("LOWER(COALESCE(codigo, '')) LIKE ? ESCAPE '\\'", [$patron])
                ->orWhereRaw("COALESCE(codbarra, '') LIKE ? ESCAPE '\\'", [$patron]));
        }
        // El código exacto primero: es lo que se busca al leer la etiqueta.
        $filas = $consulta->orderByRaw("CASE WHEN LOWER(COALESCE(codigo, '')) = ? OR codbarra = ? THEN 0 ELSE 1 END", [$texto, $texto])
            ->orderBy('nombrearticulo')->limit(20)->get(['codarticulo', 'codigo', 'nombrearticulo as nombre']);

        $precios = $this->precios($ruc, $filas->pluck('codarticulo')->all());

        return response()->json($filas->map(fn ($a) => [...(array) $a, 'precio' => $precios[$a->codarticulo] ?? null]));
    }

    private function validar(Request $request, string $ruc): array
    {
        $request->merge(['nombre' => trim(preg_replace('/\s+/u', ' ', (string) $request->nombre))]);
        $tipo = (string) $request->tipo;
        $alcance = (string) $request->alcance;
        $porciento = in_array($tipo, ['porcentaje', 'por_cantidad'], true);

        $validator = validator($request->all(), [
            'nombre' => 'required|string|min:3|max:60',
            'tipo' => ['required', Rule::in(Promocion::TIPOS)],
            'valor' => $tipo === 'lleva_paga' ? 'nullable'
                : ['bail', 'required', 'numeric', 'gt:0', $porciento ? 'max:100' : 'max:9999999', 'decimal:0,2'],
            'lleva' => $tipo === 'lleva_paga' ? 'bail|required|integer|min:2|max:999' : 'nullable',
            'paga' => $tipo === 'lleva_paga' ? 'bail|required|integer|min:1|lt:lleva' : 'nullable',
            'desde' => $tipo === 'por_cantidad' ? 'bail|required|numeric|gt:0|max:999999|decimal:0,4' : 'nullable',
            // Un solo precio para toda la tienda casi siempre es un error de dedo.
            'alcance' => ['required', Rule::in($tipo === 'precio' ? ['articulo', 'familia'] : Promocion::ALCANCES)],
            'codarticulo' => $alcance === 'articulo'
                ? ['bail', 'required', 'integer', 'max:2147483647', Rule::exists('articulos', 'codarticulo')->where('ruc', $ruc)] : 'nullable',
            'codfamilia' => $alcance === 'familia'
                ? ['bail', 'required', 'string', 'size:3', Rule::exists('familia', 'codfamilia')->where('ruc', $ruc)] : 'nullable',
            'inicia' => 'required|date_format:Y-m-d',
            'termina' => 'nullable|date_format:Y-m-d|after_or_equal:inicia',
            'dias' => 'nullable|array',
            'dias.*' => 'integer|between:1,7|distinct',
            'activa' => 'required|boolean',
        ], [
            'nombre.required' => 'Ponle un nombre a la promoción.',
            'nombre.min' => 'Escribe un nombre más claro.',
            'nombre.max' => 'Máximo 60 caracteres.',
            'tipo.*' => 'Elige el tipo de promoción.',
            'valor.required' => $porciento ? 'Escribe el porcentaje de descuento.' : 'Escribe el precio de la promoción.',
            'valor.numeric' => 'Escribe un número.',
            'valor.gt' => $porciento ? 'El descuento debe ser mayor que 0 %.' : 'El precio debe ser mayor que 0.',
            'valor.max' => $porciento ? 'El descuento no puede pasar de 100 %.' : 'El precio es demasiado grande.',
            'valor.decimal' => 'Usa como máximo 2 decimales.',
            'lleva.required' => 'Escribe cuántas unidades lleva.',
            'lleva.*' => 'Debe ser un número entero, de 2 en adelante.',
            'paga.required' => 'Escribe cuántas unidades paga.',
            'paga.lt' => 'Tiene que pagar menos unidades de las que lleva.',
            'paga.*' => 'Debe ser un número entero, de 1 en adelante.',
            'desde.required' => 'Escribe desde qué cantidad aplica.',
            'desde.*' => 'La cantidad debe ser un número mayor que 0.',
            'alcance.in' => $tipo === 'precio' ? 'Un precio especial se pone a un artículo o a una familia.' : 'Elige a qué se aplica.',
            'alcance.required' => 'Elige a qué se aplica.',
            'codarticulo.required' => 'Elige el artículo.',
            'codarticulo.*' => 'Ese artículo no es de la empresa.',
            'codfamilia.required' => 'Elige la familia.',
            'codfamilia.*' => 'Esa familia no es de la empresa.',
            'inicia.*' => 'Elige la fecha de inicio.',
            'termina.after_or_equal' => 'Debe terminar el mismo día o después de empezar.',
            'termina.date_format' => 'La fecha de fin no es válida.',
            'dias.*' => 'Los días no son válidos.',
        ]);
        $validator->after(function (Validator $v) use ($request) {
            if ($v->errors()->isEmpty() && ! $this->algunDiaAplica($request->inicia, $request->termina, $request->dias ?? [])) {
                $v->errors()->add('dias', 'Entre esas fechas no cae ningún '.implode(' ni ', array_map(fn ($d) => self::DIAS[(int) $d], $request->dias)).'.');
            }
        });
        $datos = $validator->validate();
        $dias = array_map('intval', $datos['dias'] ?? []);
        sort($dias);

        // Lo que no corresponde al tipo o al alcance se guarda vacío.
        return [
            ...collect($datos)->only(['nombre', 'tipo', 'alcance', 'inicia', 'activa'])->all(),
            'valor' => $tipo === 'lleva_paga' ? null : $datos['valor'],
            'lleva' => $tipo === 'lleva_paga' ? $datos['lleva'] : null,
            'paga' => $tipo === 'lleva_paga' ? $datos['paga'] : null,
            'desde' => $tipo === 'por_cantidad' ? $datos['desde'] : null,
            'codarticulo' => $alcance === 'articulo' ? $datos['codarticulo'] : null,
            'codfamilia' => $alcance === 'familia' ? $datos['codfamilia'] : null,
            'termina' => $datos['termina'] ?? null,
            'dias' => $dias === [] || count($dias) === 7 ? null : $dias,
        ];
    }

    private function algunDiaAplica(string $inicia, ?string $termina, array $dias): bool
    {
        if ($dias === [] || ! $termina) {
            return true;
        }
        $dia = Carbon::parse($inicia);
        for ($i = 0; $i < 7 && $dia->format('Y-m-d') <= $termina; $i++, $dia->addDay()) {
            if (in_array((int) $dia->format('N'), array_map('intval', $dias), true)) {
                return true;
            }
        }

        return false;
    }

    private function formatear(Collection $promociones, string $ruc): Collection
    {
        $articulos = DB::table('articulos')->where('ruc', $ruc)->whereIn('codarticulo', $promociones->pluck('codarticulo')->filter()->unique())
            ->get(['codarticulo', 'codigo', 'nombrearticulo'])->keyBy('codarticulo');
        $familias = DB::table('familia')->where('ruc', $ruc)->whereIn('codfamilia', $promociones->pluck('codfamilia')->filter()->unique())
            ->pluck('familia', 'codfamilia');
        $precios = $this->precios($ruc, $articulos->keys()->all());
        $hoy = now()->format('Y-m-d');

        return $promociones->map(function (Promocion $p) use ($articulos, $familias, $precios, $hoy) {
            $inicia = substr((string) $p->inicia, 0, 10);
            $termina = $p->termina ? substr((string) $p->termina, 0, 10) : null;

            return [
                ...$p->only(['id', 'nombre', 'tipo', 'valor', 'lleva', 'paga', 'desde', 'alcance', 'codarticulo', 'codfamilia', 'dias', 'activa']),
                'inicia' => $inicia,
                'termina' => $termina,
                'articulo' => $p->codarticulo ? [
                    'codarticulo' => $p->codarticulo,
                    'codigo' => $articulos[$p->codarticulo]->codigo ?? null,
                    'nombre' => $articulos[$p->codarticulo]->nombrearticulo ?? 'Artículo eliminado',
                    'precio' => $precios[$p->codarticulo] ?? null,
                ] : null,
                'familia' => $p->codfamilia ? trim((string) ($familias[$p->codfamilia] ?? 'Familia eliminada')) : null,
                'estado' => match (true) {
                    $termina !== null && $termina < $hoy => 'vencida',
                    ! $p->activa => 'pausada',
                    $inicia > $hoy => 'programada',
                    default => 'vigente',
                },
                'aplica_hoy' => ! $p->dias || in_array((int) now()->format('N'), $p->dias, true),
            ];
        })->values();
    }

    /** Precio normal, para el ejemplo del formulario. @return array<int, ?float> */
    private function precios(string $ruc, array $codigos): array
    {
        $lista = DB::table('lista_precios')->where('ruc', $ruc)->where('estado', 1)->orderBy('id')->value('id');

        return $codigos === [] ? [] : CatalogoVenta::precios($ruc, $lista, $codigos);
    }

    private function sinTildes(string $texto): string
    {
        return strtr($texto, ['á' => 'a', 'é' => 'e', 'í' => 'i', 'ó' => 'o', 'ú' => 'u', 'ü' => 'u', 'ñ' => 'n']);
    }

    /** Igual que sinTildes(), en SQL que entienden PostgreSQL y SQLite. */
    private function sinTildesSql(string $sql): string
    {
        foreach (['á' => 'a', 'é' => 'e', 'í' => 'i', 'ó' => 'o', 'ú' => 'u', 'ü' => 'u', 'ñ' => 'n'] as $con => $sin) {
            $sql = "REPLACE(REPLACE({$sql}, '{$con}', '{$sin}'), '".mb_strtoupper($con)."', '{$sin}')";
        }

        return $sql;
    }

    private function rucAdministrado(Request $request): string
    {
        abort_unless($request->user()->administraEmpresaActiva(), 403, 'Solo quien administra maneja las promociones.');

        return $request->user()->ruc;
    }
}
