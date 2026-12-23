<?php

namespace App\Support;

use Illuminate\Validation\ValidationException;

/**
 * Cobro de una venta con una o varias formas de pago.
 *
 * Reglas:
 * - Lo pagado debe cubrir el total.
 * - Solo el efectivo puede exceder el total (genera vuelto); tarjeta, Yape, Plin o
 *   transferencia no pueden sumar más que el total.
 * - En `ventaformapago` se graba el monto APLICADO (el efectivo menos el vuelto), de modo que
 *   la suma de las formas de pago = total de la venta. El vuelto va en ventas.VUEL_VENTA.
 */
final class PagosVenta
{
    /**
     * @param  array<int, array{forma_pago_id:int, monto:float|int|string|null, referencia?:string|null}>  $pagos
     * @param  array<int, array{descripcion:string, efectivo:bool}>  $formas  formas activas por id
     * @return array{pagos: array<int, array{forma_pago_id:int, recibido:float, aplicado:float, referencia:?string}>, vuelto: float, recibido: float}
     *
     * @throws ValidationException
     */
    public static function distribuir(array $pagos, float $total, array $formas): array
    {
        $total = round($total, 2);
        $efectivoId = collect($formas)->search(fn ($f) => $f['efectivo']);

        if ($total <= 0.0) {
            return ['pagos' => [], 'vuelto' => 0.0, 'recibido' => 0.0]; // regalo: descuento autorizado del 100 %
        }
        if ($pagos === []) {
            if ($efectivoId === false) {
                throw ValidationException::withMessages(['pagos' => 'Indica la forma de pago.']);
            }
            $pagos = [['forma_pago_id' => $efectivoId, 'monto' => $total]];
        }

        $lineas = [];
        $suma = 0.0;
        $noEfectivo = 0.0;
        foreach (array_values($pagos) as $i => $p) {
            $id = (int) $p['forma_pago_id'];
            if (! isset($formas[$id])) {
                throw ValidationException::withMessages(["pagos.{$i}.forma_pago_id" => 'Forma de pago no válida.']);
            }
            $monto = round((float) $p['monto'], 2);
            if ($monto <= 0) {
                throw ValidationException::withMessages(["pagos.{$i}.monto" => 'El monto debe ser mayor que 0.']);
            }
            $suma += $monto;
            if (! $formas[$id]['efectivo']) {
                $noEfectivo += $monto;
            }
            $lineas[] = [
                'forma_pago_id' => $id,
                'recibido' => $monto,
                'aplicado' => $monto,
                'referencia' => isset($p['referencia']) && trim((string) $p['referencia']) !== '' ? trim((string) $p['referencia']) : null,
                'efectivo' => $formas[$id]['efectivo'],
            ];
        }
        $suma = round($suma, 2);
        $noEfectivo = round($noEfectivo, 2);

        if ($noEfectivo > $total) {
            throw ValidationException::withMessages([
                'pagos' => 'Tarjeta, Yape, Plin o transferencia no pueden superar el total ('.self::soles($total).'). Solo el efectivo da vuelto.',
            ]);
        }
        if ($suma < $total) {
            throw ValidationException::withMessages(['pagos' => 'Falta cobrar '.self::soles($total - $suma).'.']);
        }

        // El vuelto sale del efectivo: se descuenta de las últimas líneas en efectivo.
        $vuelto = round($suma - $total, 2);
        $porDescontar = $vuelto;
        for ($i = count($lineas) - 1; $i >= 0 && $porDescontar > 0; $i--) {
            if (! $lineas[$i]['efectivo']) {
                continue;
            }
            $quita = min($porDescontar, $lineas[$i]['aplicado']);
            $lineas[$i]['aplicado'] = round($lineas[$i]['aplicado'] - $quita, 2);
            $porDescontar = round($porDescontar - $quita, 2);
        }

        $lineas = array_values(array_filter($lineas, fn ($l) => $l['aplicado'] > 0));

        return [
            'pagos' => array_map(fn ($l) => array_diff_key($l, ['efectivo' => true]), $lineas),
            'vuelto' => $vuelto,
            'recibido' => $suma,
        ];
    }

    private static function soles(float $monto): string
    {
        return 'S/ '.number_format($monto, 2);
    }
}
