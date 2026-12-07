<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Support\TenantContext;
use App\Support\Ubigeo;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Validator;

/**
 * Sucursales (establecimientos) de la empresa activa, con los datos que pide la
 * facturación electrónica: código de establecimiento SUNAT y ubigeo.
 * `user_ruc` se mantiene sincronizado porque lo usan stored procedures existentes.
 */
class SucursalesController extends Controller
{
    private const COLUMNAS = ['id', 'nombre', 'direccion', 'estado', 'cod_establecimiento', 'ubigeo', 'departamento', 'provincia', 'distrito'];

    // GET /api/sucursales
    public function index(Request $request): JsonResponse
    {
        return response()->json(
            DB::table('sucursal')->where('user_ruc', $request->user()->ruc)->where('estado', 1)
                ->orderBy('id')->get(self::COLUMNAS)
        );
    }

    // POST /api/sucursales
    public function store(Request $request): JsonResponse
    {
        $ruc = $request->user()->ruc;
        $datos = $this->validar($request, $ruc);

        $id = DB::table('sucursal')->insertGetId($datos + [
            'user_ruc' => $ruc,
            'empresa_id' => app(TenantContext::class)->id(),
            'estado' => 1,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Sucursal creada correctamente',
            'data' => DB::table('sucursal')->where('id', $id)->first(self::COLUMNAS),
        ], 201);
    }

    // PUT /api/sucursales/{id}
    public function update(Request $request, $id): JsonResponse
    {
        $ruc = $request->user()->ruc;
        if (! $this->pertenece($id, $ruc)) {
            return response()->json(['message' => 'Sucursal no encontrada'], 404);
        }

        $datos = $this->validar($request, $ruc, (int) $id);
        DB::table('sucursal')->where('id', $id)->update($datos + ['updated_at' => now()]);

        return response()->json(['success' => true, 'message' => 'Sucursal actualizada correctamente']);
    }

    // DELETE /api/sucursales/{id} — baja lógica.
    public function destroy(Request $request, $id): JsonResponse
    {
        $ruc = $request->user()->ruc;
        if (! $this->pertenece($id, $ruc)) {
            return response()->json(['message' => 'Sucursal no encontrada'], 404);
        }

        $almacenes = DB::table('sucursal_almacen as sa')->join('almacen as a', 'a.id', '=', 'sa.almacen_id')
            ->where('sa.sucursal_id', $id)->where('sa.estado', 1)->where('a.estado', 1)->count();
        if ($almacenes > 0) {
            return response()->json([
                'message' => "No se puede eliminar: tiene {$almacenes} almacén(es) activo(s). Elimínalos o muévelos primero.",
            ], 422);
        }

        DB::table('sucursal')->where('id', $id)->update(['estado' => 0, 'updated_at' => now()]);

        return response()->json(['success' => true, 'message' => 'Sucursal eliminada']);
    }

    // ------------------------------------------------------------------------

    private function validar(Request $request, ?string $ruc, ?int $ignorar = null): array
    {
        $texto = fn ($v) => trim(preg_replace('/\s+/u', ' ', (string) $v));
        $request->merge([
            'nombre' => $texto($request->nombre),
            'direccion' => $texto($request->direccion),
            'cod_establecimiento' => preg_replace('/\D/', '', (string) $request->cod_establecimiento),
            'ubigeo' => preg_replace('/\D/', '', (string) $request->ubigeo),
            'provincia' => mb_strtoupper($texto($request->provincia)),
            'distrito' => mb_strtoupper($texto($request->distrito)),
        ]);

        $validator = validator($request->all(), [
            'nombre' => 'required|string|min:2|max:100',
            'direccion' => 'required|string|min:5|max:200',
            'cod_establecimiento' => ['required', 'regex:/^\d{4}$/'],
            'ubigeo' => ['required', 'regex:/^\d{6}$/'],
            'provincia' => 'required|string|min:2|max:100',
            'distrito' => 'required|string|min:2|max:100',
        ], [
            'nombre.required' => 'Escribe el nombre de la sucursal.',
            'nombre.min' => 'El nombre debe tener al menos 2 caracteres.',
            'direccion.required' => 'La dirección es obligatoria (sale en los comprobantes).',
            'direccion.min' => 'Escribe la dirección completa.',
            'cod_establecimiento.required' => 'Ingresa el código de establecimiento SUNAT.',
            'cod_establecimiento.regex' => 'El código de establecimiento tiene 4 dígitos (0000 = domicilio fiscal).',
            'ubigeo.required' => 'Ingresa el ubigeo.',
            'ubigeo.regex' => 'El ubigeo tiene 6 dígitos (ej. 130101).',
            'provincia.required' => 'Ingresa la provincia.',
            'distrito.required' => 'Ingresa el distrito.',
        ]);

        $validator->after(function (Validator $v) use ($request, $ruc, $ignorar) {
            if (! $v->errors()->has('ubigeo') && ! Ubigeo::esValido($request->ubigeo)) {
                $v->errors()->add('ubigeo', 'Ubigeo no válido: los 2 primeros dígitos son el departamento (01–25) y ni la provincia ni el distrito pueden ser 00.');
            }

            $activas = DB::table('sucursal')->where('user_ruc', $ruc)->where('estado', 1)
                ->when($ignorar, fn ($q) => $q->where('id', '<>', $ignorar));
            if (! $v->errors()->has('nombre') && (clone $activas)->whereRaw('LOWER(nombre) = ?', [mb_strtolower($request->nombre)])->exists()) {
                $v->errors()->add('nombre', 'Ya existe una sucursal con ese nombre.');
            }
            if (! $v->errors()->has('cod_establecimiento') && (clone $activas)->where('cod_establecimiento', $request->cod_establecimiento)->exists()) {
                $v->errors()->add('cod_establecimiento', "El código {$request->cod_establecimiento} ya lo usa otra sucursal.");
            }
        });

        $datos = $validator->validate();
        $datos['departamento'] = Ubigeo::departamento($datos['ubigeo']);

        return $datos;
    }

    private function pertenece($id, ?string $ruc): bool
    {
        return ctype_digit((string) $id)
            && DB::table('sucursal')->where('id', (int) $id)->where('user_ruc', $ruc)->exists();
    }
}
