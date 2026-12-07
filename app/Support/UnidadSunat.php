<?php

namespace App\Support;

/**
 * Códigos de unidad de medida del Catálogo N.° 03 de SUNAT (UN/ECE Rec. 20) más usados en
 * comercio minorista. La facturación electrónica rechaza códigos fuera del catálogo, por eso
 * el mantenedor solo permite elegir de esta lista.
 */
final class UnidadSunat
{
    public const CODIGOS = [
        'NIU' => 'Unidad (bienes)',
        'ZZ' => 'Unidad (servicios)',
        'C62' => 'Uno (pieza)',
        'KGM' => 'Kilogramo',
        'GRM' => 'Gramo',
        'MGM' => 'Miligramo',
        'TNE' => 'Tonelada',
        'LBR' => 'Libra',
        'ONZ' => 'Onza',
        'LTR' => 'Litro',
        'MLT' => 'Mililitro',
        'GLL' => 'Galón',
        'MTQ' => 'Metro cúbico',
        'MTR' => 'Metro',
        'CMT' => 'Centímetro',
        'MMT' => 'Milímetro',
        'KTM' => 'Kilómetro',
        'MTK' => 'Metro cuadrado',
        'FOT' => 'Pie',
        'INH' => 'Pulgada',
        'YRD' => 'Yarda',
        'BX' => 'Caja',
        'PK' => 'Paquete',
        'DZN' => 'Docena',
        'CEN' => 'Ciento',
        'MIL' => 'Millar',
        'BG' => 'Bolsa',
        'SA' => 'Saco',
        'BO' => 'Botella',
        'BJ' => 'Balde',
        'CA' => 'Lata',
        'TU' => 'Tubo',
        'CY' => 'Cilindro',
        'BLL' => 'Barril',
        'RO' => 'Rollo',
        'SET' => 'Juego',
        'PR' => 'Par',
        'KT' => 'Kit',
        'HUR' => 'Hora',
        'DAY' => 'Día',
        'MON' => 'Mes',
    ];

    public static function existe(?string $codigo): bool
    {
        return array_key_exists(strtoupper((string) $codigo), self::CODIGOS);
    }

    /** [{codigo, descripcion}] para los desplegables. */
    public static function catalogo(): array
    {
        return array_map(
            fn ($codigo, $descripcion) => ['codigo' => $codigo, 'descripcion' => $descripcion],
            array_keys(self::CODIGOS),
            self::CODIGOS
        );
    }
}
