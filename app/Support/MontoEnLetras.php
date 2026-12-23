<?php

namespace App\Support;

/** Importe en letras para los comprobantes: 1521.5 → "MIL QUINIENTOS VEINTIUNO CON 50/100 SOLES". */
final class MontoEnLetras
{
    private const HASTA_29 = ['CERO', 'UNO', 'DOS', 'TRES', 'CUATRO', 'CINCO', 'SEIS', 'SIETE', 'OCHO', 'NUEVE', 'DIEZ', 'ONCE', 'DOCE',
        'TRECE', 'CATORCE', 'QUINCE', 'DIECISÉIS', 'DIECISIETE', 'DIECIOCHO', 'DIECINUEVE', 'VEINTE', 'VEINTIUNO', 'VEINTIDÓS', 'VEINTITRÉS',
        'VEINTICUATRO', 'VEINTICINCO', 'VEINTISÉIS', 'VEINTISIETE', 'VEINTIOCHO', 'VEINTINUEVE'];
    private const DECENAS = [3 => 'TREINTA', 'CUARENTA', 'CINCUENTA', 'SESENTA', 'SETENTA', 'OCHENTA', 'NOVENTA'];
    private const CENTENAS = [1 => 'CIENTO', 'DOSCIENTOS', 'TRESCIENTOS', 'CUATROCIENTOS', 'QUINIENTOS', 'SEISCIENTOS', 'SETECIENTOS',
        'OCHOCIENTOS', 'NOVECIENTOS'];

    public static function soles(float|int|string $monto): string
    {
        $centimos = DescuentosVenta::centimos($monto);

        return self::entero(intdiv($centimos, 100)).' CON '.str_pad((string) ($centimos % 100), 2, '0', STR_PAD_LEFT).'/100 SOLES';
    }

    public static function entero(int $n): string
    {
        if ($n >= 1_000_000) {
            $millones = intdiv($n, 1_000_000);

            return self::unir($millones === 1 ? 'UN MILLÓN' : self::apocopar(self::entero($millones)).' MILLONES', $n % 1_000_000);
        }
        if ($n >= 1000) {
            $miles = intdiv($n, 1000);

            return self::unir($miles === 1 ? 'MIL' : self::apocopar(self::entero($miles)).' MIL', $n % 1000);
        }
        if ($n >= 100) {
            return $n === 100 ? 'CIEN' : self::unir(self::CENTENAS[intdiv($n, 100)], $n % 100);
        }
        if ($n >= 30) {
            return self::DECENAS[intdiv($n, 10)].($n % 10 ? ' Y '.self::HASTA_29[$n % 10] : '');
        }

        return self::HASTA_29[$n];
    }

    private static function unir(string $texto, int $resto): string
    {
        return $resto ? $texto.' '.self::entero($resto) : $texto;
    }

    /** Delante de MIL o MILLONES, "UNO" pierde la O: treinta y un mil, veintiún mil. */
    private static function apocopar(string $texto): string
    {
        return preg_replace(['/VEINTIUNO$/u', '/UNO$/u'], ['VEINTIÚN', 'UN'], $texto);
    }
}
