<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\Kardex;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class DetalleFacturacionController extends Controller
{
    /**
     * Verifica que la facturación pertenezca a la empresa del usuario autenticado
     * (la facturación se asocia al tenant a través del proveedor).
     */
    private function facturacionPerteneceAlUsuario($facturacionId): bool
    {
        return DB::table('facturacion')
            ->join('proveedores', 'facturacion.cod_proveedor', '=', 'proveedores.id')
            ->where('facturacion.id', $facturacionId)
            ->where('proveedores.user_ruc', auth()->user()->ruc)
            ->exists();
    }

    /**
     * Igual que la anterior, pero partiendo del id del detalle.
     */
    private function detallePerteneceAlUsuario($detalleId): bool
    {
        return DB::table('detallefacturacion')
            ->join('facturacion', 'detallefacturacion.facturacion_id', '=', 'facturacion.id')
            ->join('proveedores', 'facturacion.cod_proveedor', '=', 'proveedores.id')
            ->where('detallefacturacion.id', $detalleId)
            ->where('proveedores.user_ruc', auth()->user()->ruc)
            ->exists();
    }

    // GET /api/detalle-facturacion?facturacion_id=...
    public function index(Request $request)
    {
        $facturacion_id = $request->query('facturacion_id');
        if (!$facturacion_id) {
            return response()->json(['error' => 'Falta facturacion_id'], 400);
        }

        if (!$this->facturacionPerteneceAlUsuario($facturacion_id)) {
            return response()->json(['error' => 'Facturación no encontrada'], 404);
        }

        try {
            $detalles = DB::select("SELECT * FROM sp_obtenerDetallesFacturacion(?)", [$facturacion_id]);
            return response()->json($detalles);
        } catch (\Exception $e) {
            return response()->json([
                'error' => 'Error al obtener detalles',
                'message' => $e->getMessage()
            ], 500);
        }
    }

    /** Cambia una línea y corrige el kardex en la misma transacción. */
    private function cambiar(Request $request, int $compraId, \Closure $cambio)
    {
        return DB::transaction(function () use ($request, $compraId, $cambio) {
            $compra = DB::table('facturacion')->where('id', $compraId)->lockForUpdate()->first();
            abort_unless($compra && (int) $compra->estado === 1, 404, 'Esta compra ya fue eliminada.');
            $resultado = $cambio();
            Kardex::sincronizarCompra($compraId, $request->user(), $request->boolean('permitir_negativo'));

            return $resultado;
        });
    }

    // POST /api/detalle-facturacion
    public function store(Request $request)
    {
        $datos = $request->validate([
            'facturacion_id' => 'required|integer',
            'cod_articulo' => ['required', 'integer', Rule::exists('articulos', 'codarticulo')->where('ruc', $request->user()->ruc)],
            'cantidad' => 'required|numeric|gt:0|decimal:0,4',
            'precio_unitario' => 'required|numeric|min:0',
        ]);
        abort_unless($this->facturacionPerteneceAlUsuario($datos['facturacion_id']), 404, 'Compra no encontrada.');

        $id = $this->cambiar($request, (int) $datos['facturacion_id'], fn () => DB::table('detallefacturacion')->insertGetId([
            ...$datos, 'estado' => 1, 'created_at' => now(), 'updated_at' => now(),
        ]));

        return response()->json(['success' => true, 'message' => 'Detalle creado correctamente', 'id' => $id]);
    }

    // GET /api/detalle-facturacion/{id}
    public function show($id)
    {
        // Normalmente no hay un sp_obtenerDetalleIndividual, 
        // podrías crearlo o hacer un SELECT manual
        if (!$this->detallePerteneceAlUsuario($id)) {
            return response()->json(['error' => 'Detalle no encontrado'], 404);
        }

        try {
            $detalle = DB::table('detallefacturacion')
                ->where('id', $id)
                ->where('estado', 1)
                ->first();
            if (!$detalle) {
                return response()->json(['error' => 'Detalle no encontrado o inactivo'], 404);
            }
            return response()->json($detalle);
        } catch (\Exception $e) {
            return response()->json([
                'error'   => 'Error al obtener detalle',
                'message' => $e->getMessage()
            ], 500);
        }
    }

    // PUT /api/detalle-facturacion/{id}
    public function update(Request $request, $id)
    {
        $datos = $request->validate(['cantidad' => 'required|numeric|gt:0|decimal:0,4', 'precio_unitario' => 'required|numeric|min:0']);
        abort_unless($this->detallePerteneceAlUsuario($id), 404, 'Detalle no encontrado.');
        $this->cambiar($request, $this->compraDe($id), fn () => DB::table('detallefacturacion')->where('id', $id)->where('estado', 1)->update([...$datos, 'updated_at' => now()]));

        return response()->json(['success' => true, 'message' => 'Detalle actualizado correctamente']);
    }

    // DELETE /api/detalle-facturacion/{id}
    public function destroy(Request $request, $id)
    {
        abort_unless($this->detallePerteneceAlUsuario($id), 404, 'Detalle no encontrado.');
        $this->cambiar($request, $this->compraDe($id), fn () => DB::table('detallefacturacion')->where('id', $id)->update(['estado' => 0, 'updated_at' => now()]));

        return response()->json(['success' => true, 'message' => 'Detalle eliminado']);
    }

    private function compraDe($detalleId): int
    {
        return (int) DB::table('detallefacturacion')->where('id', $detalleId)->value('facturacion_id');
    }
}
