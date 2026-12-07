<?php

namespace App\Services;

use App\Models\CajaTurno;
use Illuminate\Support\Facades\DB;

/**
 * Arqueo de un turno de caja: ventas del turno agrupadas por forma de pago.
 *
 * Efectivo esperado en caja = monto de apertura + efectivo cobrado (ya sin vuelto).
 * Diferencia = efectivo contado − esperado (negativa = faltante, positiva = sobrante).
 */
final class ArqueoCaja
{
    /** Billetes y monedas en soles para el conteo del cierre. */
    public const DENOMINACIONES = [200, 100, 50, 20, 10, 5, 2, 1, 0.5, 0.2, 0.1];

    /**
     * @return array{ventas:int, total:float, vuelto:float, formas: array<int, array{id:int, descripcion:string, efectivo:bool, monto:float, operaciones:int}>, efectivo_ventas:float, efectivo_esperado:float}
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
            ->groupBy('fp.ID_FPAGO')
            ->selectRaw('fp."ID_FPAGO" as id, SUM(fp."TMONT_FORMAP") as monto, COUNT(*) as operaciones')
            ->get()
            ->keyBy(fn ($f) => (int) $f->id);

        $formas = DB::table('maestroformapago')->orderBy('codformapago')->get(['codformapago', 'descripcion'])
            ->map(fn ($f) => [
                'id' => (int) $f->codformapago,
                'descripcion' => mb_convert_case(mb_strtolower(trim($f->descripcion)), MB_CASE_TITLE),
                'efectivo' => mb_strtoupper(trim($f->descripcion)) === 'EFECTIVO',
                'monto' => round((float) ($porForma[(int) $f->codformapago]->monto ?? 0), 2),
                'operaciones' => (int) ($porForma[(int) $f->codformapago]->operaciones ?? 0),
            ])
            ->values()
            ->all();

        $efectivo = round(collect($formas)->where('efectivo', true)->sum('monto'), 2);

        return [
            'ventas' => (int) $cabecera->cantidad,
            'total' => round((float) $cabecera->total, 2),
            'vuelto' => round((float) $cabecera->vuelto, 2),
            'formas' => $formas,
            'efectivo_ventas' => $efectivo,
            'efectivo_esperado' => round($turno->monto_apertura + $efectivo, 2),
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
