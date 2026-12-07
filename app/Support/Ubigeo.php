<?php

namespace App\Support;

/**
 * Ubigeo INEI (6 dígitos: departamento 2 + provincia 2 + distrito 2), p. ej. 130101 =
 * La Libertad / Trujillo / Trujillo. Lo exige la facturación electrónica en la dirección
 * del establecimiento emisor.
 */
final class Ubigeo
{
    public const DEPARTAMENTOS = [
        '01' => 'AMAZONAS', '02' => 'ÁNCASH', '03' => 'APURÍMAC', '04' => 'AREQUIPA', '05' => 'AYACUCHO',
        '06' => 'CAJAMARCA', '07' => 'CALLAO', '08' => 'CUSCO', '09' => 'HUANCAVELICA', '10' => 'HUÁNUCO',
        '11' => 'ICA', '12' => 'JUNÍN', '13' => 'LA LIBERTAD', '14' => 'LAMBAYEQUE', '15' => 'LIMA',
        '16' => 'LORETO', '17' => 'MADRE DE DIOS', '18' => 'MOQUEGUA', '19' => 'PASCO', '20' => 'PIURA',
        '21' => 'PUNO', '22' => 'SAN MARTÍN', '23' => 'TACNA', '24' => 'TUMBES', '25' => 'UCAYALI',
    ];

    public static function esValido(?string $ubigeo): bool
    {
        return (bool) preg_match('/^\d{6}$/', (string) $ubigeo)
            && isset(self::DEPARTAMENTOS[substr($ubigeo, 0, 2)])
            && substr($ubigeo, 2, 2) !== '00'
            && substr($ubigeo, 4, 2) !== '00';
    }

    public static function departamento(?string $ubigeo): ?string
    {
        return self::DEPARTAMENTOS[substr((string) $ubigeo, 0, 2)] ?? null;
    }

    /** [{codigo, nombre}] para el desplegable. */
    public static function departamentos(): array
    {
        return array_map(
            fn ($codigo, $nombre) => ['codigo' => (string) $codigo, 'nombre' => $nombre],
            array_keys(self::DEPARTAMENTOS),
            self::DEPARTAMENTOS
        );
    }
}
