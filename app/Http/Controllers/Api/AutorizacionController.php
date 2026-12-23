<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

/** Historial de permisos usados en la caja (los escribe App\Services\Autorizador). Solo quien administra. */
class AutorizacionController extends Controller
{
    private const TIPOS = ['descuento' => 'Descuento', 'precio' => 'Cambio de precio', 'credito' => 'Venta al crédito', 'anulacion' => 'Anulación', 'devolucion' => 'Devolución', 'cotizacion' => 'Cotización', 'pin_fallido' => 'PIN incorrecto'];
    private const POR_PAGINA = 25;

    // GET /api/autorizaciones?tipo=&buscar=&pagina=
    public function index(Request $request): JsonResponse
    {
        abort_unless($request->user()->administraEmpresaActiva(), 403, 'Solo quien administra ve las autorizaciones.');
        $datos = $request->validate([
            'tipo' => ['nullable', Rule::in(array_keys(self::TIPOS))], 'buscar' => 'nullable|string|max:100', 'pagina' => 'nullable|integer|min:1',
        ]);

        $consulta = DB::table('autorizaciones as a')
            ->leftJoin('users as s', 's.id', '=', 'a.solicitado_por')->leftJoin('users as j', 'j.id', '=', 'a.autorizado_por')
            ->where('a.ruc', $request->user()->ruc)
            ->when($datos['tipo'] ?? null, fn ($q, $tipo) => $q->where('a.tipo', $tipo));
        foreach (array_slice(preg_split('/\s+/u', mb_strtolower(trim($datos['buscar'] ?? '')), -1, PREG_SPLIT_NO_EMPTY), 0, 6) as $palabra) {
            $patron = '%'.addcslashes($palabra, '%_\\').'%';
            $consulta->where(function ($q) use ($patron) {
                foreach (['s.name', 'j.name', 'a.referencia', 'a.detalle'] as $columna) {
                    $q->orWhereRaw("LOWER(COALESCE({$columna}, '')) LIKE ? ESCAPE '\\'", [$patron]);
                }
            });
        }
        $pagina = $consulta->orderByDesc('a.id')->paginate(self::POR_PAGINA, [
            'a.id', 'a.tipo', 'a.referencia', 'a.detalle', 'a.created_at', 'a.solicitado_por', 'a.autorizado_por', 's.name as solicita', 'j.name as autoriza',
        ], 'pagina', $datos['pagina'] ?? 1);

        return response()->json([
            'autorizaciones' => collect($pagina->items())->map(fn ($a) => [
                'id' => (int) $a->id,
                'tipo' => $a->tipo,
                'tipo_nombre' => self::TIPOS[$a->tipo] ?? $a->tipo,
                'solicita' => $a->solicita ?? '—',
                'autoriza' => $a->autoriza ?? '—',
                'propia' => (int) $a->solicitado_por === (int) $a->autorizado_por, // lo hizo quien administra, sin PIN
                'referencia' => $a->referencia,
                'detalle' => $a->detalle,
                'fecha' => Carbon::parse($a->created_at)->toIso8601String(),
            ]),
            'pagina' => $pagina->currentPage(),
            'paginas' => $pagina->lastPage(),
            'total' => $pagina->total(),
        ]);
    }
}
