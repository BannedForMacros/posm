<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Almacen;
use App\Models\Caja;
use App\Models\CajaTurno;
use App\Models\User;
use App\Services\ArqueoCaja;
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
     * `hoy`, `cajas`, `ultimasVentas` y `porAgotarse` son de este momento: no dependen del periodo.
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
        $dias = $reporte->porDia();
        [$porDia, $porMes] = $this->porDiaYMes($dias);
        $top = $this->topArticulos($productos, (int) ($datos['limite'] ?? 5));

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
                'topArticulos' => $top,
                'ventasPorSucursal' => $reporte->porSucursal(),
                // Un solo mes: todos sus días hasta hoy, también los que no tuvieron ventas.
                'dias' => $anio && $mes ? array_map(fn ($d) => ['dia' => $d['dia'], 'ventas' => $d['ventas'], 'neto' => $d['neto']], $dias) : null,
                'fichas' => (object) $this->fichas($ruc, $productos, array_column($top, 'Articulo')),
                'hoy' => $this->hoy($ruc),
                'cajas' => $this->cajas($user),
                'ultimasVentas' => $this->ultimasVentas($ruc),
                'porAgotarse' => $this->porAgotarse($ruc),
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

    /** Familia y foto de los más vendidos, por nombre: con esto el panel los dibuja. */
    private function fichas(string $ruc, array $productos, array $nombres): array
    {
        $elegidos = collect($productos)->whereIn('producto', $nombres);
        $fotos = DB::table('articulos')->where('ruc', $ruc)->whereIn('codarticulo', $elegidos->pluck('cod')->filter(fn ($c) => ctype_digit($c))->map(fn ($c) => (int) $c)->all())
            ->pluck('foto', 'codarticulo');

        return $elegidos->groupBy('producto')->map(fn ($g) => [
            'familia' => $g->first()['familia'],
            'foto' => $g->map(fn ($p) => $this->foto($p['cod'], $fotos[$p['cod']] ?? null))->filter()->first(),
        ])->all();
    }

    /** Lleva el nombre del archivo para que el navegador no muestre una foto anterior. */
    private function foto(int|string $cod, ?string $archivo): ?string
    {
        return $archivo && str_starts_with($archivo, 'articulos/') ? "/api/articulos-manage/{$cod}/foto?v=".substr(md5($archivo), 0, 8) : null;
    }

    /** Lo vendido hoy, hora por hora, junto al mismo día de la semana pasada (completo). */
    private function hoy(string $ruc): array
    {
        $dia = function (string $fecha) use ($ruc): array {
            $horas = (new ReporteVentas($ruc, $fecha, $fecha))->porHora();
            $ventas = array_sum(array_column($horas, 'ventas'));

            return [
                'fecha' => $fecha,
                'neto' => round(array_sum(array_column($horas, 'neto')), 2),
                'ventas' => $ventas,
                'ticket' => $ventas ? round(array_sum(array_column($horas, 'vendido')) / $ventas, 2) : 0.0,
                'horas' => array_map(fn ($h) => ['hora' => $h['hora'], 'neto' => $h['neto'], 'ventas' => $h['ventas']], $horas),
            ];
        };

        return [...$dia(now()->format('Y-m-d')), 'semana_pasada' => $dia(now()->subDays(7)->format('Y-m-d'))];
    }

    /** Turnos abiertos ahora y, después, las cajas activas que están libres. */
    private function cajas(User $user): array
    {
        $abiertos = CajaTurno::with(['user:id,name', 'caja'])->where('ruc', $user->ruc)->where('estado', CajaTurno::ABIERTO)->orderBy('abierto_en')->get();
        $filas = $abiertos->map(function (CajaTurno $t) use ($user) {
            $resumen = ArqueoCaja::resumen($t);
            $ve = ! $t->cierre_ciego || $user->administraEmpresaActiva();

            return [
                'id' => $t->caja_id,
                'nombre' => $t->caja?->nombre ?? 'Caja',
                'cajero' => $t->user?->name,
                'abierta_desde' => $t->abierto_en?->toIso8601String(),
                'ventas' => $resumen['ventas'],
                'vendido' => $ve ? $resumen['total'] : null,
                'efectivo' => $ve ? $resumen['efectivo_esperado'] : null,
            ];
        });
        $libres = Caja::where('ruc', $user->ruc)->where('estado', true)->whereNotIn('id', $abiertos->pluck('caja_id')->filter())->orderBy('id')->get(['id', 'nombre'])
            ->map(fn (Caja $c) => ['id' => $c->id, 'nombre' => $c->nombre, 'cajero' => null, 'abierta_desde' => null, 'ventas' => 0, 'vendido' => null, 'efectivo' => null]);

        return $filas->concat($libres)->values()->all();
    }

    private function ultimasVentas(string $ruc): array
    {
        return DB::table('ventas')->where('RUCEMPRESA', $ruc)
            ->where('FEMI_VENTA', '<', now()->addDay()->format('Y-m-d')) // una fecha futura mal digitada no es la última venta
            ->orderByDesc('FEMI_VENTA')->orderByRaw('COALESCE("HORAEMISION", \'\') DESC')->orderByDesc('NUME_VENTA')->limit(6)
            ->get(['COD_DOCUMENTO', 'SERI_VENTA', 'NUME_VENTA', 'FEMI_VENTA', 'HORAEMISION', 'RAZONSOCIALCLI', 'CREA_USUARIO', 'TOTAL_VENTA', 'ESTA_VENTA'])
            ->map(fn ($v) => (array) $v + ['anulada' => $v->ESTA_VENTA !== null && (int) $v->ESTA_VENTA === 0])->all();
    }

    /**
     * Artículos activos que llegaron a su stock mínimo (o a cero), sumando los almacenes de la empresa.
     * Primero los agotados y, entre ellos, los que más se vendieron en los últimos 30 días. null = ninguna caja controla stock.
     */
    private function porAgotarse(string $ruc): ?array
    {
        $cajas = Caja::where('ruc', $ruc)->where('estado', true)->pluck('vender_sin_stock');
        if ($cajas->isNotEmpty() && $cajas->every(fn ($sinControl) => (bool) $sinControl)) {
            return null;
        }
        $vendidos = array_column((new ReporteVentas($ruc, now()->subDays(30)->format('Y-m-d'), now()->format('Y-m-d')))->porProducto()['productos'], 'cantidad', 'cod');
        $familias = DB::table('familia')->where('ruc', $ruc)->pluck('familia', 'codfamilia');
        $filas = DB::table('articulos as a')->join('inventario as i', fn ($j) => $j->on('i.cod_articulo', '=', 'a.codarticulo')->on('i.ruc', '=', 'a.ruc'))
            ->where('a.ruc', $ruc)->where('a.estado', 1)->whereIn('i.almacen_id', Almacen::deEmpresa($ruc)->pluck('id'))
            ->groupBy('a.codarticulo', 'a.nombrearticulo', 'a.codfamilia', 'a.foto', 'a.stockminimo')
            ->havingRaw('SUM(i.stock) <= COALESCE(a.stockminimo, 0)')
            ->selectRaw('a.codarticulo, a.nombrearticulo, a.codfamilia, a.foto, COALESCE(a.stockminimo, 0) AS minimo, SUM(i.stock) AS stock')->get()
            ->map(fn ($a) => [
                'cod' => (int) $a->codarticulo, 'nombre' => $a->nombrearticulo, 'familia' => $familias[$a->codfamilia] ?? null,
                'foto' => $this->foto($a->codarticulo, $a->foto), 'stock' => round((float) $a->stock, 4), 'minimo' => round((float) $a->minimo, 4),
            ]);

        return [
            'total' => $filas->count(),
            'agotados' => $filas->where('stock', '<=', 0)->count(),
            'articulos' => $filas->sort(fn ($a, $b) => ($b['stock'] <= 0) <=> ($a['stock'] <= 0)
                ?: ($vendidos[$b['cod']] ?? 0) <=> ($vendidos[$a['cod']] ?? 0) ?: strcmp((string) $a['nombre'], (string) $b['nombre']))->take(6)->values()->all(),
        ];
    }
}
