<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\WarehouseDocumentDetail;
use App\Services\Kardex;

class WarehouseDocumentDetailController extends Controller
{
    /**
     * GET /api/warehouse-movements
     * Retorna todos los detalles de almacén (movimientos),
     * filtrando por almacen_id y product_id si se pasan ?almacen_id=... &product_id=...
     */
    public function movementsIndex(Request $request)
    {
        \Log::info('Entrando a movementsIndex...');
    
        $almacenId = $request->query('almacen_id');
        $productId = $request->query('product_id');
    
        try {
            // Carga la relación con warehouseDocument (almacen, operacion, user) y articulo.
            // Solo movimientos de la empresa del usuario autenticado.
            $query = WarehouseDocumentDetail::with([
                'warehouseDocument.almacen',
                'warehouseDocument.operacion',
                'warehouseDocument.user',
                'articulo'
            ])->whereHas('warehouseDocument', function($q) use ($request) {
                $q->where('ruc', $request->user()->ruc);
            });
    
            // Filtro por almacén
            if ($almacenId) {
                $query->whereHas('warehouseDocument', function($q) use ($almacenId) {
                    $q->where('almacen_id', $almacenId);
                });
            }
    
            // Filtro por producto (cod_articulo)
            if ($productId) {
                $query->where('cod_articulo', $productId);
            }
    
            // Orden descendente
            $movements = $query->orderBy('id', 'desc')->get();
    
            \Log::info('Movimientos obtenidos: ' . count($movements));
    
            return response()->json($movements, 200);
        } catch (\Exception $e) {
            \Log::error('Error en movementsIndex: ' . $e->getMessage());
            return response()->json([
                'error'   => 'Error al obtener movimientos',
                'message' => $e->getMessage()
            ], 500);
        }
    }

    /** GET /api/kardex?almacen_id&cod_articulo&desde&hasta&pagina — movimientos con el saldo tras cada uno. */
    public function kardex(Request $request)
    {
        $datos = $request->validate([
            'almacen_id' => 'required|integer', 'cod_articulo' => 'required|integer',
            'desde' => 'nullable|date_format:Y-m-d', 'hasta' => 'nullable|date_format:Y-m-d|after_or_equal:desde', 'pagina' => 'nullable|integer|min:1',
        ]);

        return response()->json(Kardex::historia($request->user()->ruc, (int) $datos['almacen_id'], (int) $datos['cod_articulo'], $datos['desde'] ?? null, $datos['hasta'] ?? null, (int) ($datos['pagina'] ?? 1)));
    }
}
