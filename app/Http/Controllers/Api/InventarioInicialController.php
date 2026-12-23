<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Almacen;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class InventarioInicialController extends Controller
{
    /**
     * GET /api/inventario-inicial
     * Llama a tu SP para listar artículos del inventario inicial (con filtros).
     */
    public function index(Request $request)
    {
        $user = $request->user();
        if (!$user) {
            return response()->json(['error' => 'Usuario no autenticado'], 401);
        }

        try {
            $almacenId  = $request->query('almacen_id', 0);
            $busqueda   = $request->query('busqueda', '');

            // Llamamos a tu SP (ajusta el nombre si cambió):
            $lista = DB::select("SELECT * FROM sp_listarArticulosInventario(?, ?, ?)", [
                $user->ruc,
                $almacenId,
                $busqueda
            ]);

            return response()->json($lista, 200);
        } catch (\Exception $e) {
            return response()->json([
                'error'   => 'Error al obtener inventario inicial',
                'message' => $e->getMessage()
            ], 500);
        }
    }

    /**
     * POST /api/inventario-inicial/registrar-stock  { almacen_id, cod_articulo, stock_inicial }
     * Es la primera línea del kardex: se anota una sola vez y suma al stock lo mismo que anota.
     */
    public function registrarStockInicial(Request $request)
    {
        $ruc = $request->user()->ruc;
        $datos = $request->validate([
            'almacen_id' => 'required|integer', 'cod_articulo' => 'required|integer', 'stock_inicial' => 'required|numeric|min:0|max:9999999|decimal:0,4',
        ]);
        $this->exigirPropios($ruc, $datos);
        $clave = ['ruc' => $ruc, 'almacen_id' => $datos['almacen_id'], 'cod_articulo' => $datos['cod_articulo']];
        $cantidad = round((float) $datos['stock_inicial'], 4);

        DB::transaction(function () use ($clave, $cantidad) {
            DB::table('articulos')->where('codarticulo', $clave['cod_articulo'])->lockForUpdate()->first(); // dos clics a la vez van en fila
            $actual = DB::table('inventario_inicial')->where($clave)->orderBy('id')->first();
            // Aunque esté inactivo, ese stock ya se sumó: anotarlo otra vez lo contaría doble.
            if ($actual && (float) $actual->stock_inicial != 0.0) {
                throw ValidationException::withMessages(['stock_inicial' => 'Este artículo ya tiene su stock inicial en ese almacén.']);
            }
            $actual
                ? DB::table('inventario_inicial')->where('id', $actual->id)->update(['stock_inicial' => $cantidad, 'activo' => 1, 'updated_at' => now()])
                : DB::table('inventario_inicial')->insert([...$clave, 'stock_inicial' => $cantidad, 'activo' => 1, 'created_at' => now(), 'updated_at' => now()]);
            DB::statement(
                'INSERT INTO inventario (ruc, almacen_id, cod_articulo, stock, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)
                 ON CONFLICT (ruc, almacen_id, cod_articulo) DO UPDATE SET stock = inventario.stock + excluded.stock, updated_at = excluded.updated_at',
                [$clave['ruc'], $clave['almacen_id'], $clave['cod_articulo'], $cantidad, now(), now()]
            );
        });

        return response()->json(['success' => true, 'message' => 'Stock inicial registrado']);
    }

    /** El artículo y el almacén tienen que ser de la empresa activa. */
    private function exigirPropios(string $ruc, array $datos): void
    {
        if (! Almacen::deEmpresa($ruc)->firstWhere('id', (int) $datos['almacen_id'])) {
            throw ValidationException::withMessages(['almacen_id' => 'El almacén no pertenece a la empresa.']);
        }
        if (! DB::table('articulos')->where('ruc', $ruc)->where('codarticulo', $datos['cod_articulo'])->exists()) {
            throw ValidationException::withMessages(['cod_articulo' => 'El artículo no pertenece a la empresa.']);
        }
    }

    /**
     * PUT /api/inventario-inicial/update-estado
     * Body: { codarticulo, activo }
     * Actualiza el campo 'activo' en la tabla 'inventario_inicial'.
     */
    public function updateEstado(Request $request)
    {
        $request->validate([
            'codarticulo' => 'required|integer',
            'activo'      => 'required|integer',
            'almacen_id'  => 'nullable|integer'
        ]);

        // Solo se actualizan registros de la empresa del usuario autenticado
        $query = DB::table('inventario_inicial')
            ->where('ruc', $request->user()->ruc)
            ->where('cod_articulo', $request->codarticulo);

        if ($request->filled('almacen_id')) {
            $query->where('almacen_id', $request->almacen_id);
        }

        $query->update(['activo' => $request->activo]);

        return response()->json([
            'success' => true,
            'message' => 'Estado actualizado correctamente'
        ], 200);
    }

    public function showStockInicial(Request $request)
    {
        $almacenId   = $request->query('almacen_id');
        $codArticulo = $request->query('cod_articulo');
    
        // Verificamos si vienen ambos parámetros
        if (!$almacenId || !$codArticulo) {
            return response()->json(['error' => 'Faltan parámetros'], 400);
        }
    
        try {
            $fila = DB::table('inventario_inicial')
                ->where('almacen_id', $almacenId)
                ->where('cod_articulo', $codArticulo)
                ->where('ruc', auth()->user()->ruc)
                ->first();
    
            if (!$fila) {
                return response()->json(['stock_inicial' => 0]);
            }
    
            return response()->json(['stock_inicial' => $fila->stock_inicial]);
        } catch (\Exception $e) {
            return response()->json([
                'error' => 'Error al obtener stock inicial',
                'message' => $e->getMessage()
            ], 500);
        }
    }

    public function registrarMinMax(Request $request)
    {
        $user = $request->user();
        if (!$user) {
            return response()->json(['error' => 'Usuario no autenticado'], 401);
        }

        // Validaciones mínimas
        $request->validate([
            'almacen_id'   => 'required|integer',
            'cod_articulo' => 'required|integer',
            'stock_minimo' => 'nullable|numeric',
            'stock_maximo' => 'nullable|numeric'
        ]);
        $this->exigirPropios($user->ruc, $request->only('almacen_id', 'cod_articulo'));

        try {
            // Convertir '' a NULL si deseas
            $stockMin = $request->input('stock_minimo') === '' ? null : $request->input('stock_minimo');
            $stockMax = $request->input('stock_maximo') === '' ? null : $request->input('stock_maximo');

            // Llamar al SP
            DB::select('SELECT * FROM sp_registrarStockMinMax(?, ?, ?, ?, ?)', [
                $user->ruc,
                $request->almacen_id,
                $request->cod_articulo,
                $stockMin ?? 0, // si deseas guardar 0 en caso de null
                $stockMax ?? 0  // o lo que gustes
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Stock mínimo/máximo asignado correctamente'
            ], 200);

        } catch (\Exception $e) {
            return response()->json([
                'error'   => 'Error al asignar stock mínimo/máximo',
                'message' => $e->getMessage()
            ], 500);
        }
    }
}
    
