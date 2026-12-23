<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Almacen;
use App\Services\Kardex;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class FacturacionController extends Controller
{
    /** Si dos operaciones se cruzan, la base cancela una: se repite sola en vez de mostrar un error. */
    private const INTENTOS = 3;

    // GET /api/facturacion
// En el método index() del controlador
public function index()
{
    try {
        $rucUsuario = auth()->user()->ruc;

        $facturaciones = DB::table('facturacion')
            ->join('proveedores', 'facturacion.cod_proveedor', '=', 'proveedores.id')
            ->leftJoin('tipo_documento', 'facturacion.tipo_documento', '=', 'tipo_documento.id')
            ->leftJoin('almacen', 'facturacion.almacen_id', '=', 'almacen.id')
            ->leftJoin('sucursal', 'facturacion.sucursal_id', '=', 'sucursal.id')
            ->where('facturacion.estado', 1)
            ->where('proveedores.user_ruc', $rucUsuario)
            ->select(
                'facturacion.*',
                'proveedores.razon_social as nombre_proveedor',
                'proveedores.ruc as ruc_proveedor',
                'tipo_documento.descripcion as tipo_documento_descripcion',
                'almacen.nombre as almacen_nombre',
                'sucursal.nombre as sucursal_nombre'
            )
            ->selectRaw('EXISTS (SELECT 1 FROM warehouse_document w WHERE w.facturacion_id = facturacion.id) AS mueve_stock')
            ->orderBy('facturacion.created_at', 'desc')
            ->get();
            
        return response()->json($facturaciones);
        
    } catch (\Exception $e) {
        return response()->json([
            'error' => 'Error al obtener facturaciones',
            'message' => $e->getMessage()
        ], 500);
    }
}

    // POST /api/facturacion
    public function store(Request $request)
    {
        $user = $request->user();
        $datos = $request->validate([
            'tipo_documento' => ['required', 'integer', Rule::exists('tipo_documento', 'id')],
            // En BD son varchar(50): las series reales son alfanuméricas (p.ej. "F001")
            'num_serie' => 'required|string|max:50',
            'num_documento' => 'required|string|max:50',
            'cod_proveedor' => ['required', 'integer', Rule::exists('proveedores', 'id')->where('user_ruc', $user->ruc)],
            'fecha' => 'required|date',
            'valor_compra' => 'required|numeric|min:0',
            ...$this->reglasDetalle($user->ruc, 'required'),
            // Con almacén la compra mueve stock; sin él solo queda anotada.
            'generar_almacen' => 'boolean',
            'almacen_id' => 'required_if:generar_almacen,true|nullable|integer',
            'permitir_negativo' => 'boolean',
        ]);

        // El almacén debe ser de la empresa: se guarda en la compra y recibe el stock.
        $almacen = $request->filled('almacen_id') ? Almacen::deEmpresa($user->ruc)->firstWhere('id', (int) $request->almacen_id) : null;
        if ($request->filled('almacen_id') && ! $almacen) {
            throw ValidationException::withMessages(['almacen_id' => 'El almacén no pertenece a la empresa.']);
        }

        try {
            $id = DB::transaction(function () use ($datos, $user, $almacen, $request) {
                $id = DB::table('facturacion')->insertGetId([
                    'tipo_documento' => $datos['tipo_documento'], 'num_serie' => trim($datos['num_serie']), 'num_documento' => trim($datos['num_documento']),
                    'cod_proveedor' => $datos['cod_proveedor'], 'fecha' => $datos['fecha'], 'valor_compra' => $datos['valor_compra'], 'estado' => 1,
                    'almacen_id' => $almacen?->id, 'sucursal_id' => $almacen?->sucursal_id, 'created_at' => now(), 'updated_at' => now(),
                ]);
                $this->guardarDetalles($id, $datos['detalles']);
                if ($request->boolean('generar_almacen')) {
                    Kardex::registrarCompra(DB::table('facturacion')->find($id), $user, $request->boolean('permitir_negativo'));
                }

                return $id;
            }, self::INTENTOS);
        } catch (UniqueConstraintViolationException) {
            return response()->json(['error' => true, 'message' => 'Ya existe una compra con ese tipo de documento, serie y número para este proveedor.'], 422);
        }

        return response()->json(['success' => true, 'message' => 'Compra registrada', 'id' => $id]);
    }

    private function reglasDetalle(string $ruc, string $presencia): array
    {
        return [
            'detalles' => "{$presencia}|array|min:1|max:500",
            'detalles.*.cod_articulo' => ['required', 'integer', Rule::exists('articulos', 'codarticulo')->where('ruc', $ruc)],
            'detalles.*.cantidad' => 'required|numeric|gt:0|max:9999999|decimal:0,4',
            'detalles.*.precio_unitario' => 'required|numeric|min:0|max:9999999',
        ];
    }

    private function guardarDetalles(int $id, array $detalles): void
    {
        DB::table('detallefacturacion')->insert(array_map(fn ($d) => [
            'facturacion_id' => $id, 'cod_articulo' => $d['cod_articulo'], 'cantidad' => $d['cantidad'], 'precio_unitario' => $d['precio_unitario'],
            'estado' => 1, 'created_at' => now(), 'updated_at' => now(),
        ], $detalles));
    }

    /** Bloquea la compra vigente de la empresa: dos personas editándola o eliminándola van en fila. */
    private function bloquear(int|string $id): object
    {
        abort_unless($this->perteneceAlUsuario($id), 404, 'Compra no encontrada.');
        $compra = DB::table('facturacion')->where('id', $id)->lockForUpdate()->first();
        abort_unless($compra && (int) $compra->estado === 1, 404, 'Esta compra ya fue eliminada.');

        return $compra;
    }

    /**
     * Verifica que la facturación pertenezca a la empresa del usuario autenticado
     * (la facturación se asocia al tenant a través del proveedor).
     */
    private function perteneceAlUsuario($id): bool
    {
        return DB::table('facturacion')
            ->join('proveedores', 'facturacion.cod_proveedor', '=', 'proveedores.id')
            ->where('facturacion.id', $id)
            ->where('proveedores.user_ruc', auth()->user()->ruc)
            ->exists();
    }

    // GET /api/facturacion/{id}
    public function show($id)
    {
        try {
            if (!$this->perteneceAlUsuario($id)) {
                return response()->json(['error' => 'Facturación no encontrada'], 404);
            }
            // Obtener cabecera
            $factArr = DB::select("SELECT * FROM sp_obtenerFacturacion(?)", [$id]);
            if (empty($factArr)) {
                return response()->json(['error' => 'Facturación no encontrada o inactiva'], 404);
            }
            $fact = $factArr[0];
            $ubicacion = DB::table('facturacion as f')
                ->leftJoin('almacen as a', 'a.id', '=', 'f.almacen_id')
                ->leftJoin('sucursal as s', 's.id', '=', 'f.sucursal_id')
                ->where('f.id', $id)
                ->first(['f.almacen_id', 'a.nombre as almacen_nombre', 's.nombre as sucursal_nombre']);
            $fact = (object) array_merge((array) $fact, (array) $ubicacion);

            // Obtener detalles
            $detalles = DB::select("SELECT * FROM sp_obtenerDetallesFacturacion(?)", [$id]);

            return response()->json([
                'facturacion' => $fact,
                'detalles'    => $detalles
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'error'   => 'Error al obtener la facturación',
                'message' => $e->getMessage()
            ], 500);
        }
    }

    /**
     * PUT /api/facturacion/{id}  { fecha, valor_compra, detalles?, permitir_negativo? }
     * Si cambian las cantidades, el kardex registra la diferencia.
     */
    public function update(Request $request, $id)
    {
        $datos = $request->validate([
            'fecha' => 'required|date',
            'valor_compra' => 'required|numeric|min:0',
            // Opcional: si no se envían detalles, solo se actualiza la cabecera
            ...$this->reglasDetalle($request->user()->ruc, 'sometimes'),
            'permitir_negativo' => 'boolean',
        ]);

        DB::transaction(function () use ($request, $id, $datos) {
            $compra = $this->bloquear($id);
            DB::table('facturacion')->where('id', $compra->id)->update(['fecha' => $datos['fecha'], 'valor_compra' => $datos['valor_compra'], 'updated_at' => now()]);
            if (isset($datos['detalles'])) {
                DB::table('detallefacturacion')->where('facturacion_id', $compra->id)->where('estado', 1)->update(['estado' => 0, 'updated_at' => now()]);
                $this->guardarDetalles($compra->id, $datos['detalles']);
                Kardex::sincronizarCompra($compra->id, $request->user(), $request->boolean('permitir_negativo'));
            }
        }, self::INTENTOS);

        return response()->json(['success' => true, 'message' => 'Compra actualizada']);
    }

    // DELETE /api/facturacion/{id}  { permitir_negativo? } — la compra se conserva inactiva y su stock se descuenta.
    public function destroy(Request $request, $id)
    {
        $request->validate(['permitir_negativo' => 'boolean']);
        $movio = DB::transaction(function () use ($request, $id) {
            $compra = $this->bloquear($id);
            DB::table('facturacion')->where('id', $compra->id)->update(['estado' => 0, 'updated_at' => now()]);

            return Kardex::sincronizarCompra($compra->id, $request->user(), $request->boolean('permitir_negativo'));
        }, self::INTENTOS);

        return response()->json(['success' => true, 'message' => $movio ? 'Compra eliminada y stock corregido' : 'Compra eliminada']);
    }
}
