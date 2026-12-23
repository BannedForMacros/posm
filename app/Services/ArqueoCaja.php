<?php

namespace App\Services;

use App\Models\CajaMovimiento;
use App\Models\CajaTurno;
use Illuminate\Support\Facades\DB;

/**
 * Arqueo de un turno de caja: ventas del turno y cobranzas de crédito, por forma de pago.
 *
 * Efectivo esperado en caja = apertura + efectivo de ventas (ya sin vuelto) + efectivo de cobranzas
 * + ingresos − retiros. Lo vendido al crédito cuenta como venta, pero no es dinero en la caja.
 * Diferencia = efectivo contado − esperado (negativa = faltante, positiva = sobrante).
 */
final class ArqueoCaja
{
    /** Billetes y monedas en soles para el conteo del cierre. */
    public const DENOMINACIONES = [200, 100, 50, 20, 10, 5, 2, 1, 0.5, 0.2, 0.1];

    /**
     * Los turnos cerrados guardan el suyo: los antiguos no tienen `cobranzas*` ni `formas[].credito`.
     *
     * @return array{ventas:int, total:float, vuelto:float, formas: array<int, array{id:int, descripcion:string, efectivo:bool, credito:bool, monto:float, operaciones:int}>, efectivo_ventas:float, cobranzas: array<int, array{id:int, descripcion:string, efectivo:bool, monto:float, operaciones:int}>, cobranzas_cantidad:int, cobranzas_efectivo:float, ingresos:float, retiros:float, movimientos:array, efectivo_esperado:float}
     */
    public static function resumen(CajaTurno $turno): array
    {
        $ventas = DB::table('ventas')
            ->where('RUCEMPRESA', $turno->ruc)
            ->where('cierre_caja', (string) $turno->id)
            ->where(fn ($q) => $q->whereNull('ESTA_VENTA')->orWhere('ESTA_VENTA', 1));

        $cabecera = (clone $ventas)->selectRaw('COUNT(*) as cantidad, COALESCE(SUM("TOTAL_VENTA"), 0) as total, COALESCE(SUM("VUEL_VENTA"), 0) as vuelto')->first();

        $porForma = DB::table('ventaformapago as fp')
            ->joinSub(
                (clone $ventas)->select('COD_DOCUMENTO', 'SERI_VENTA', 'NUME_VENTA'),
                'v',
                fn ($j) => $j->on('v.COD_DOCUMENTO', '=', 'fp.COD_DOCUMENTO')
                    ->on('v.SERI_VENTA', '=', 'fp.SERI_VENTA')
                    ->on('v.NUME_VENTA', '=', 'fp.NUME_VENTAS')
            )
            // Otra empresa puede tener la misma serie y número: solo cuentan los pagos de esta.
            ->where(fn ($q) => $q->where('fp.RUCEMPRESA', $turno->ruc)->orWhereNull('fp.RUCEMPRESA'))
            ->groupBy('fp.ID_FPAGO')
            ->selectRaw('fp."ID_FPAGO" as id, SUM(fp."TMONT_FORMAP") as monto, COUNT(*) as operaciones')
            ->get()
            ->keyBy(fn ($f) => (int) $f->id);

        $maestro = DB::table('maestroformapago')->orderBy('codformapago')->get(['codformapago', 'descripcion', 'tipocredito']);
        $conMontos = fn ($montos) => $maestro->map(fn ($f) => [
            'id' => (int) $f->codformapago,
            'descripcion' => mb_convert_case(mb_strtolower(trim($f->descripcion)), MB_CASE_TITLE),
            'efectivo' => mb_strtoupper(trim($f->descripcion)) === 'EFECTIVO',
            'credito' => (bool) $f->tipocredito,
            'monto' => round((float) ($montos[(int) $f->codformapago]->monto ?? 0), 2),
            'operaciones' => (int) ($montos[(int) $f->codformapago]->operaciones ?? 0),
        ]);
        $formas = $conMontos($porForma)->values()->all();

        // Deudas cobradas en este turno: es dinero de ventas anteriores, no suma a lo vendido.
        $cobranzas = $conMontos(DB::table('cobranzas')->where('caja_turno_id', $turno->id)->where('ruc', $turno->ruc)
            ->groupBy('forma_pago_id')->selectRaw('forma_pago_id as id, SUM(monto) as monto, COUNT(*) as operaciones')->get()
            ->keyBy(fn ($f) => (int) $f->id))
            ->where('operaciones', '>', 0)->map(fn ($f) => array_diff_key($f, ['credito' => true]))->values();
        $cobranzasEfectivo = round($cobranzas->where('efectivo', true)->sum('monto'), 2);

        // Lo devuelto en efectivo ya sale como retiro; lo demás se informa para cuadrar Yape, tarjeta, etc.
        $devoluciones = $conMontos(DB::table('devoluciones')->where('caja_turno_id', $turno->id)->where('ruc', $turno->ruc)->whereNotNull('forma_pago_id')
            ->groupBy('forma_pago_id')->selectRaw('forma_pago_id as id, SUM(total - aplicado_credito) as monto, COUNT(*) as operaciones')->get()
            ->keyBy(fn ($f) => (int) $f->id))
            ->where('monto', '>', 0)->map(fn ($f) => array_diff_key($f, ['credito' => true]))->values();

        $movimientos = CajaMovimiento::with('user:id,name')->where('caja_turno_id', $turno->id)->orderBy('id')->get();
        $ingresos = round($movimientos->where('tipo', CajaMovimiento::INGRESO)->sum('monto'), 2);
        $retiros = round($movimientos->where('tipo', CajaMovimiento::RETIRO)->sum('monto'), 2);
        $efectivo = round(collect($formas)->where('efectivo', true)->sum('monto'), 2);

        return [
            'ventas' => (int) $cabecera->cantidad,
            'total' => round((float) $cabecera->total, 2),
            'vuelto' => round((float) $cabecera->vuelto, 2),
            'formas' => $formas,
            'efectivo_ventas' => $efectivo,
            'cobranzas' => $cobranzas->all(),
            'cobranzas_cantidad' => (int) $cobranzas->sum('operaciones'),
            'cobranzas_efectivo' => $cobranzasEfectivo,
            'devoluciones' => $devoluciones->all(),
            'ingresos' => $ingresos,
            'retiros' => $retiros,
            'movimientos' => $movimientos->map(fn (CajaMovimiento $m) => [
                'id' => $m->id,
                'tipo' => $m->tipo,
                'monto' => $m->monto,
                'motivo' => $m->motivo,
                'usuario' => $m->user?->name,
                'fecha' => $m->created_at?->toIso8601String(),
            ])->values()->all(),
            'efectivo_esperado' => round($turno->monto_apertura + $efectivo + $cobranzasEfectivo + $ingresos - $retiros, 2),
        ];
    }

    /** Total contado a partir de las cantidades por denominación: ["200" => 1, "0.5" => 4]. */
    public static function totalDenominaciones(array $cantidades): float
    {
        $total = 0.0;
        foreach (self::DENOMINACIONES as $valor) {
            $total += $valor * max(0, (int) ($cantidades[(string) $valor] ?? 0));
        }

        return round($total, 2);
    }
}
