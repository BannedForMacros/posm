<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\ReporteVentas;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\Response;

/** Reportes de venta. Solo quien administra la empresa activa. Las reglas de dinero están en ReporteVentas. */
class ReporteVentasController extends Controller
{
    private const MAX_DIAS = 366;
    private const MAX_OPERACIONES = 300;
    private const DIAS = [1 => 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
    private const TIPOS = ['descuento' => 'Descuento', 'precio' => 'Cambio de precio', 'credito' => 'Crédito', 'anulacion' => 'Anulación', 'devolucion' => 'Devolución'];

    /** GET /api/reportes/ventas?desde&hasta&caja_id&user_id */
    public function index(Request $request): JsonResponse
    {
        $f = $this->filtros($request);
        [$antesDesde, $antesHasta] = self::periodoAnterior($f['desde'], $f['hasta']);
        $r = $this->reporte($f);
        $operaciones = $r->operaciones(self::MAX_OPERACIONES + 1);

        return response()->json([
            'periodo' => ['desde' => $f['desde'], 'hasta' => $f['hasta']],
            'anterior' => ['desde' => $antesDesde, 'hasta' => $antesHasta] + $this->reporte(['desde' => $antesDesde, 'hasta' => $antesHasta] + $f)->resumen(),
            'resumen' => $r->resumen(),
            'dias' => $r->porDia(),
            'semana' => $r->porDiaSemana(),
            'horas' => $r->porHora(),
            'cajeros' => $r->porCajero(),
            'formas_pago' => $r->porFormaPago(),
            'operaciones' => array_slice($operaciones, 0, self::MAX_OPERACIONES),
            'hay_mas_operaciones' => count($operaciones) > self::MAX_OPERACIONES,
            'filtros' => $this->opciones($request->user()->ruc),
        ]);
    }

    /** GET /api/reportes/ventas/productos — aparte: es la única sección que lee el detalle línea por línea. */
    public function productos(Request $request): JsonResponse
    {
        return response()->json($this->reporte($this->filtros($request))->porProducto());
    }

    /** GET /api/reportes/ventas/exportar?seccion=… — CSV que Excel abre directo. */
    public function exportar(Request $request): Response
    {
        $f = $this->filtros($request);
        $secciones = ['resumen', 'dias', 'semana', 'horas', 'cajeros', 'productos', 'familias', 'formas_pago', 'control', 'operaciones'];
        $seccion = $request->validate(['seccion' => ['required', Rule::in($secciones)]])['seccion'];
        $filas = $this->filasCsv($seccion, $this->reporte($f));

        $salida = fopen('php://temp', 'r+');
        fwrite($salida, "\xEF\xBB\xBF"); // sin esto Excel rompe las tildes
        foreach ($filas as $fila) {
            fputcsv($salida, array_map(self::celda(...), $fila), ';', '"', '', "\r\n");
        }
        rewind($salida);
        $csv = stream_get_contents($salida);
        fclose($salida);

        $opciones = $this->opciones($f['ruc']);
        $extra = collect([
            collect($opciones['cajas'])->firstWhere('id', $f['caja_id'])['nombre'] ?? null,
            collect($opciones['cajeros'])->firstWhere('id', $f['user_id'])['nombre'] ?? null,
        ])->filter()->map(fn ($n) => '_'.Str::slug($n))->implode('');
        $nombre = 'ventas_'.str_replace('_', '-', $seccion)."_{$f['desde']}_{$f['hasta']}{$extra}.csv";

        return response($csv, 200, ['Content-Type' => 'text/csv; charset=UTF-8', 'Content-Disposition' => "attachment; filename=\"{$nombre}\"", 'Cache-Control' => 'no-store']);
    }

    /**
     * Periodo con el que se compara: mismo tramo del mes anterior si empieza un día 1; hasta una
     * semana, los mismos días de la semana anterior; en otro caso, los días inmediatamente anteriores.
     *
     * @return array{0:string, 1:string}
     */
    public static function periodoAnterior(string $desde, string $hasta): array
    {
        $d = CarbonImmutable::parse($desde);
        $h = CarbonImmutable::parse($hasta);
        $dias = (int) $d->diffInDays($h) + 1;
        if ($d->day === 1 && $dias > 1) {
            $meses = ($h->year - $d->year) * 12 + $h->month - $d->month + 1;
            $antes = $h->subMonthsNoOverflow($meses);

            return [$d->subMonthsNoOverflow($meses)->format('Y-m-d'), ($h->isLastOfMonth() ? $antes->endOfMonth() : $antes)->format('Y-m-d')];
        }
        $salto = max(7, $dias);

        return [$d->subDays($salto)->format('Y-m-d'), $h->subDays($salto)->format('Y-m-d')];
    }

    // ------------------------------------------------------------------------

    /** @return array{ruc:string, desde:string, hasta:string, caja_id:?int, user_id:?int} */
    private function filtros(Request $request): array
    {
        $user = $request->user();
        abort_unless($user->administraEmpresaActiva(), 403, 'Solo quien administra la empresa ve los reportes.');

        $datos = $request->validate([
            'desde' => 'required|date_format:Y-m-d|after_or_equal:2000-01-01',
            'hasta' => 'required|date_format:Y-m-d|after_or_equal:desde|before:2100-01-01',
            'caja_id' => ['nullable', 'integer', Rule::exists('cajas', 'id')->where('ruc', $user->ruc)],
            'user_id' => ['nullable', 'integer', Rule::in(collect($this->cajeros($user->ruc))->pluck('id'))],
        ], [
            'desde.*' => 'Elige una fecha de inicio válida.',
            'hasta.after_or_equal' => 'La fecha final no puede ser anterior a la inicial.',
            'hasta.*' => 'Elige una fecha final válida.',
            'caja_id.*' => 'Esa caja no es de tu empresa.',
            'user_id.*' => 'Esa persona no es de tu empresa.',
        ]);
        if (CarbonImmutable::parse($datos['desde'])->diffInDays($datos['hasta']) >= self::MAX_DIAS) {
            abort(response()->json(['message' => 'Elige un periodo de un año como máximo.', 'errors' => ['hasta' => ['Elige un periodo de un año como máximo.']]], 422));
        }

        return [
            'ruc' => $user->ruc, 'desde' => $datos['desde'], 'hasta' => $datos['hasta'],
            'caja_id' => isset($datos['caja_id']) ? (int) $datos['caja_id'] : null,
            'user_id' => isset($datos['user_id']) ? (int) $datos['user_id'] : null,
        ];
    }

    private function reporte(array $f): ReporteVentas
    {
        return new ReporteVentas($f['ruc'], $f['desde'], $f['hasta'], $f['caja_id'], $f['user_id']);
    }

    private function opciones(string $ruc): array
    {
        return [
            'cajas' => DB::table('cajas')->where('ruc', $ruc)->orderBy('nombre')->get(['id', 'nombre'])->map(fn ($c) => (array) $c)->all(),
            'cajeros' => $this->cajeros($ruc),
        ];
    }

    /** Quien trabaja en la empresa o abrió caja alguna vez, aunque ya no esté. */
    private function cajeros(string $ruc): array
    {
        return DB::table('users as u')
            ->where(fn ($q) => $q
                ->whereExists(fn ($s) => $s->from('empresa_user as eu')->join('empresas as e', 'e.id', '=', 'eu.empresa_id')->whereColumn('eu.user_id', 'u.id')->where('e.ruc', $ruc))
                ->orWhereExists(fn ($s) => $s->from('caja_turnos as t')->whereColumn('t.user_id', 'u.id')->where('t.ruc', $ruc)))
            ->orderBy('u.name')->get(['u.id', 'u.name as nombre'])->map(fn ($c) => (array) $c)->all();
    }

    /** @return iterable<array> cabecera y filas */
    private function filasCsv(string $seccion, ReporteVentas $r): iterable
    {
        $movimiento = fn ($f) => [$f['ventas'], $f['vendido'], $f['devuelto'], $f['neto']];
        $titulos = ['N.º de ventas', 'Vendido (S/)', 'Devoluciones (S/)', 'Ventas netas (S/)'];

        return match ($seccion) {
            'resumen' => $this->csvResumen($r->resumen()),
            'dias' => [['Fecha', 'Día', ...$titulos], ...array_map(fn ($f) => [$f['dia'], self::DIAS[CarbonImmutable::parse($f['dia'])->dayOfWeekIso], ...$movimiento($f)], $r->porDia())],
            'semana' => [['Día', 'Días en el periodo', ...$titulos, 'Promedio por día (S/)'],
                ...array_map(fn ($f) => [self::DIAS[$f['dia_semana']], $f['dias'], ...$movimiento($f), $f['promedio']], $r->porDiaSemana())],
            'horas' => [['Hora', ...$titulos], ...array_map(fn ($f) => [$f['hora'] === null ? 'Sin hora registrada' : sprintf('%02d:00', $f['hora']), ...$movimiento($f)], $r->porHora())],
            'cajeros' => [['Cajero', ...$titulos, 'Ticket promedio (S/)'], ...array_map(fn ($f) => [$f['cajero'], ...$movimiento($f), $f['ticket']], $r->porCajero())],
            'formas_pago' => [['Forma de pago', 'Operaciones', 'Cobrado (S/)', 'Devoluciones (S/)', 'Neto (S/)'],
                ...array_map(fn ($f) => [$f['forma'], $f['operaciones'], $f['cobrado'], $f['devuelto'], $f['neto']], $r->porFormaPago())],
            'productos' => $this->csvProductos($r->porProducto()),
            'familias' => [['Familia', 'Productos', 'Cantidad', 'Vendido (S/)', 'Devoluciones (S/)', 'Ventas netas (S/)'], ...array_map(array_values(...), $r->porProducto()['familias'])],
            'control' => [['Cajero', 'Vendido (S/)', 'Descuentos manuales (S/)', 'Descuentos por promoción (S/)', 'Ventas con descuento', 'Precios cambiados', 'Rebaja por precio (S/)',
                'Ventas anuladas', 'Monto anulado (S/)', 'Devoluciones', 'Monto devuelto (S/)', 'Permisos pedidos'],
                ...array_map(fn ($f) => [$f['cajero'], $f['vendido'], $f['descuentos_manuales'], $f['promociones'], $f['ventas_con_descuento'], $f['precios_cambiados'], $f['rebaja_precios'],
                    $f['anuladas'], $f['monto_anulado'], $f['devoluciones'], $f['devuelto'], $f['autorizaciones']], $r->porCajero())],
            'operaciones' => [['Fecha', 'Qué pasó', 'Cajero', 'Autorizó', 'Comprobante', 'Detalle', 'Monto (S/)'],
                ...array_map(fn ($f) => [$f['fecha'], self::TIPOS[$f['tipo']] ?? $f['tipo'], $f['cajero'], $f['autorizo'], $f['referencia'], $f['detalle'], $f['monto']], $r->operaciones())],
        };
    }

    private function csvResumen(array $r): array
    {
        return [
            ['Concepto', 'Cantidad', 'Monto (S/)'],
            ['Vendido', $r['ventas'], $r['vendido']],
            ['Devoluciones', $r['devoluciones']['cantidad'], $r['devoluciones']['monto']],
            ['Ventas netas', $r['ventas'], $r['neto']],
            ['Ticket promedio', null, $r['ticket']],
            ['Descuentos', $r['descuentos']['cantidad'], $r['descuentos']['monto']],
            ['Ventas anuladas', $r['anuladas']['cantidad'], $r['anuladas']['monto']],
            ['Crédito otorgado', $r['credito']['cantidad'], $r['credito']['monto']],
            ['Cobranzas de créditos', $r['cobranzas']['cantidad'], $r['cobranzas']['monto']],
        ];
    }

    private function csvProductos(array $p): array
    {
        return [
            ['Código', 'Producto', 'Familia', 'Cantidad', 'Vendido (S/)', 'Devoluciones (S/)', 'Ventas netas (S/)'],
            ...array_map(fn ($f) => [$f['codigo'], $f['producto'] ?? 'Producto sin ficha', $f['familia'], $f['cantidad'], $f['vendido'], $f['devuelto'], $f['neto']], $p['productos']),
            ...($p['sin_detalle'] != 0 ? [[null, 'Ventas sin detalle de productos', null, null, $p['sin_detalle'], 0.0, $p['sin_detalle']]] : []),
        ];
    }

    /** Un texto que empiece como fórmula (=, +, -, @) se ejecutaría al abrir el archivo en Excel. */
    private static function celda(mixed $v): string
    {
        if (is_float($v)) {
            return rtrim(rtrim(number_format($v, 4, '.', ''), '0'), '.');
        }
        if (is_int($v) || $v === null) {
            return (string) $v;
        }

        return preg_match('/^[\s\x00-\x1F]*[=+\-@＝＋－＠]|^[\t\r\n]/u', $v) !== 0 ? "'{$v}" : $v;
    }
}
