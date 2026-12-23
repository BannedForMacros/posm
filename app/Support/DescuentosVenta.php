<?php

namespace App\Support;

/**
 * Promociones y descuentos de una venta, en céntimos. Gemelo de resources/js/Pages/Pos/utils/precios.js:
 * los dos se prueban con tests/fixtures/totales.json y deben dar lo mismo al céntimo.
 *
 * Por línea: bruto − (descuento manual, o si no hay, la mejor promoción). El descuento global se
 * reparte en proporción a lo que queda de cada línea.
 */
final class DescuentosVenta
{
    /**
     * @param  array<int, array{cod_articulo:int, codfamilia:?string, cantidad:float, precio:float, descuento?:float}>  $lineas
     * @param  array<int, array>  $promociones  vigentes (App\Models\Promocion::vigentesDe)
     * @return array{lineas: array<int, array{bruto:float, promocion:?string, descuento_promocion:float, descuento_manual:float, descuento:float, neto:float}>, bruto:float, descuento:float, total:float, global_excedido:bool}
     */
    public static function calcular(array $lineas, float $global, array $promociones): array
    {
        $r = [];
        foreach (array_values($lineas) as $l) {
            $bruto = self::centimos($l['cantidad'] * $l['precio']);
            $manual = min($bruto, max(0, self::centimos($l['descuento'] ?? 0)));
            [$promo, $nombre] = $manual > 0 ? [0, null] : self::mejorPromocion($l, $bruto, $promociones);
            $r[] = ['bruto' => $bruto, 'promocion' => $nombre, 'promo' => $promo, 'manual' => $manual, 'neto' => $bruto - $manual - $promo];
        }

        $base = array_sum(array_column($r, 'neto'));
        $global = max(0, self::centimos($global));
        $excedido = $global > $base;
        $partes = self::repartir(min($global, $base), array_column($r, 'neto'));

        $salida = [];
        foreach ($r as $i => $l) {
            $manual = $l['manual'] + $partes[$i];
            $salida[] = [
                'bruto' => $l['bruto'] / 100,
                'promocion' => $l['promocion'],
                'descuento_promocion' => $l['promo'] / 100,
                'descuento_manual' => $manual / 100,
                'descuento' => ($l['promo'] + $manual) / 100,
                'neto' => ($l['neto'] - $partes[$i]) / 100,
            ];
        }
        $bruto = array_sum(array_column($r, 'bruto'));
        $total = $base - min($global, $base);

        return ['lineas' => $salida, 'bruto' => $bruto / 100, 'descuento' => ($bruto - $total) / 100, 'total' => $total / 100, 'global_excedido' => $excedido];
    }

    /** Promoción que más descuenta; en empate, la más antigua. @return array{0:int, 1:?string} */
    private static function mejorPromocion(array $l, int $bruto, array $promociones): array
    {
        usort($promociones, fn ($a, $b) => $a['id'] <=> $b['id']);
        $mejor = [0, null];
        foreach ($promociones as $p) {
            $aplica = match ($p['alcance']) {
                'todo' => true,
                'familia' => $l['codfamilia'] !== null && (string) $p['codfamilia'] === (string) $l['codfamilia'],
                default => (int) $p['codarticulo'] === (int) $l['cod_articulo'],
            };
            if (! $aplica) {
                continue;
            }
            $descuento = min($bruto, max(0, self::descuento($p, $l, $bruto)));
            if ($descuento > $mejor[0]) {
                $mejor = [$descuento, $p['nombre']];
            }
        }

        return $mejor;
    }

    private static function descuento(array $p, array $l, int $bruto): int
    {
        $cantidad = (float) $l['cantidad'];

        return match ($p['tipo']) {
            'porcentaje' => self::centimos($bruto / 100 * $p['valor'] / 100),
            'precio' => $bruto - self::centimos($cantidad * $p['valor']),
            'por_cantidad' => $cantidad >= (float) $p['desde'] ? self::centimos($bruto / 100 * $p['valor'] / 100) : 0,
            'lleva_paga' => floor($cantidad) === $cantidad
                ? self::centimos(floor($cantidad / $p['lleva']) * ($p['lleva'] - $p['paga']) * $l['precio']) : 0,
            default => 0,
        };
    }

    /** Reparte céntimos en proporción a los pesos, por resto mayor; en empate, la primera línea. */
    private static function repartir(int $monto, array $pesos): array
    {
        $total = array_sum($pesos);
        if ($monto === 0 || $total === 0) {
            return array_fill(0, count($pesos), 0);
        }
        $partes = array_map(fn ($p) => intdiv($monto * $p, $total), $pesos);
        $restos = array_map(fn ($p) => $monto * $p % $total, $pesos);
        $orden = array_keys($pesos);
        usort($orden, fn ($a, $b) => $restos[$b] <=> $restos[$a] ?: $a <=> $b);
        for ($i = 0, $faltan = $monto - array_sum($partes); $i < $faltan; $i++) {
            $partes[$orden[$i]]++;
        }

        return $partes;
    }

    /** Soles a céntimos. El redondeo previo a 6 decimales quita el ruido binario (1.005 → 100.5). */
    public static function centimos(float|int|string|null $soles): int
    {
        return (int) round(round((float) $soles * 100, 6));
    }
}
