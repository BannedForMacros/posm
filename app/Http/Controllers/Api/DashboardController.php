<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CajaTurno;
use App\Models\User;
use App\Services\ReporteVentas;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Panel de inicio. Las cifras salen de ReporteVentas, igual que /reportes. */
class DashboardController extends Controller
{
    /**
     * GET /api/dashboard/graficos?mes&anio&limite
     * Sin mes o sin año abarca todos. `predeterminado=1` elige el mes en curso o, si aún no tiene
     * ventas, el último que tuvo. Con cierre a ciegas, quien no administra recibe `restringido`.
     */
    public function dashboardGraficos(Request $request): JsonResponse
    {
        $user = $request->user();
        if (! $this->veMontos($user)) {
            return response()->json(['success' => true, 'restringido' => true, 'data' => null]);
        }
        $datos = $request->validate([
            'mes' => 'nullable|integer|between:1,12',
            'anio' => 'nullable|integer|between:2000,2100',
            'limite' => 'nullable|integer|between:1,50',
        ]);

        $ruc = $user->ruc;
        $mes = isset($datos['mes']) ? (int) $datos['mes'] : null;
        $anio = isset($datos['anio']) ? (int) $datos['anio'] : null;
        [$primero, $ultimo] = $this->extremos($ruc);
        if ($request->boolean('predeterminado')) {
            [$anio, $mes] = $this->periodoPredeterminado($ultimo);
        }

        [$desde, $hasta] = match (true) {
            $anio === null => [null, null],
            $mes === null => ["{$anio}-01-01", "{$anio}-12-31"],
            default => [sprintf('%d-%02d-01', $anio, $mes), date('Y-m-t', mktime(0, 0, 0, $mes, 1, $anio))],
        };
        $reporte = new ReporteVentas($ruc, $desde, $hasta, mes: $anio === null ? $mes : null);
        $resumen = $reporte->resumen();
        $productos = $reporte->porProducto()['productos'];
        [$porDia, $porMes] = $this->porDiaYMes($reporte->porDia());

        return response()->json([
            'success' => true,
            'restringido' => false,
            'periodo' => ['mes' => $mes, 'anio' => $anio],
            'anios' => range((int) now()->format('Y'), min((int) now()->format('Y'), $primero)),
            'administra' => $user->administraEmpresaActiva(),
            'data' => [
                'stats' => [
                    'total_ventas' => $resumen['neto'],
                    'total_transacciones' => $resumen['ventas'],
                    'promedio_venta' => $resumen['ticket'],
                    'clientes_unicos' => $reporte->clientesUnicos(),
                    'devoluciones' => $resumen['devoluciones']['monto'],
                ],
                'ventasPorDia' => $porDia,
                'ventasPorMes' => $porMes,
                'ventasPorFormaPago' => array_map(
                    fn ($f) => ['FormaPago' => $f['forma'], 'MontoTotal' => $f['neto'], 'sin_registro' => $f['id'] === null],
                    $reporte->porFormaPago()
                ),
                'topArticulos' => $this->topArticulos($productos, (int) ($datos['limite'] ?? 5)),
                'ventasPorSucursal' => $reporte->porSucursal(),
            ],
        ]);
    }

    /** El cierre a ciegas no sirve si la cajera puede leer aquí cuánto se vendió. */
    private function veMontos(User $user): bool
    {
        return $user->administraEmpresaActiva() || ! (
            DB::table('cajas')->where('ruc', $user->ruc)->where('cierre_ciego', true)->exists()
            || CajaTurno::where('ruc', $user->ruc)->where('estado', CajaTurno::ABIERTO)->where('cierre_ciego', true)->exists()
        );
    }

    /** @return array{0:int, 1:?string} primer año con ventas y fecha de la última venta vigente */
    private function extremos(string $ruc): array
    {
        $ventas = DB::table('ventas')->where('RUCEMPRESA', $ruc)->whereRaw('COALESCE("ESTA_VENTA", 1) <> 0')->where('FEMI_VENTA', '>=', '2000-01-01');
        $primera = (clone $ventas)->min('FEMI_VENTA');

        return [$primera ? (int) substr($primera, 0, 4) : (int) now()->format('Y'), $ventas->where('FEMI_VENTA', '<', now()->addDay()->format('Y-m-d'))->max('FEMI_VENTA')];
    }

    /** El mes de la última venta: el actual si ya vendió, o el último con datos. @return array{0:int, 1:int} año y mes */
    private function periodoPredeterminado(?string $ultimaVenta): array
    {
        $fecha = $ultimaVenta && preg_match('/^\d{4}-\d{2}/', $ultimaVenta) ? $ultimaVenta : now()->format('Y-m-d');

        return [(int) substr($fecha, 0, 4), (int) substr($fecha, 5, 2)];
    }

    /** Por día del mes (1-31, como siempre) y por mes, para cuando se mira un año entero. */
    private function porDiaYMes(array $dias): array
    {
        $porDia = $porMes = [];
        foreach ($dias as $d) {
            if ($d['ventas'] === 0 && $d['devuelto'] == 0) {
                continue;
            }
            $dia = (int) substr($d['dia'], 8, 2);
            $mes = substr($d['dia'], 0, 7);
            $porDia[$dia] = round(($porDia[$dia] ?? 0) + $d['neto'], 2);
            $porMes[$mes] = round(($porMes[$mes] ?? 0) + $d['neto'], 2);
        }
        ksort($porDia);
        ksort($porMes);

        return [
            array_map(fn ($k, $v) => ['Dia' => $k, 'MontoTotal' => $v], array_keys($porDia), $porDia),
            array_map(fn ($k, $v) => ['Mes' => $k, 'MontoTotal' => $v], array_keys($porMes), $porMes),
        ];
    }

    private function topArticulos(array $productos, int $limite): array
    {
        return collect($productos)->whereNotNull('producto')->groupBy('producto')
            ->map(fn ($g, $nombre) => ['Articulo' => (string) $nombre, 'CantidadVendida' => round($g->sum('cantidad'), 4), 'MontoTotal' => round($g->sum('neto'), 2)])
            ->filter(fn ($a) => $a['CantidadVendida'] > 0)
            ->sort(fn ($a, $b) => $b['CantidadVendida'] <=> $a['CantidadVendida'] ?: strcmp($a['Articulo'], $b['Articulo']))
            ->take($limite)->values()->all();
    }
}
