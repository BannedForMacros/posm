<?php

namespace App\Support;

/**
 * Ubigeo INEI (6 dígitos: departamento 2 + provincia 2 + distrito 2), p. ej. 130101 =
 * La Libertad / Trujillo / Trujillo. Lo exige la facturación electrónica en la dirección
 * del establecimiento emisor.
 *
 * Catálogo completo (25 departamentos, 196 provincias, 1892 distritos) en
 * resources/data/ubigeo.json, generado desde el listado INEI publicado en
 * github.com/jmcastagnetto/ubigeo-peru-aumentado.
 */
final class Ubigeo
{
    private static ?array $catalogo = null;

    /** @return array{departamentos: array<string,string>, provincias: array<string,string>, distritos: array<string,string>} */
    public static function catalogo(): array
    {
        if (self::$catalogo === null) {
            $datos = json_decode(file_get_contents(resource_path('data/ubigeo.json')), true);
            self::$catalogo = [
                'departamentos' => $datos['departamentos'],
                'provincias' => $datos['provincias'],
                'distritos' => $datos['distritos'],
            ];
        }

        return self::$catalogo;
    }

    /** Solo ubigeos que existen en el catálogo INEI. */
    public static function esValido(?string $ubigeo): bool
    {
        return preg_match('/^\d{6}$/', (string) $ubigeo) === 1
            && isset(self::catalogo()['distritos'][$ubigeo]);
    }

    public static function departamento(?string $ubigeo): ?string
    {
        return self::catalogo()['departamentos'][substr((string) $ubigeo, 0, 2)] ?? null;
    }

    public static function provincia(?string $ubigeo): ?string
    {
        return self::catalogo()['provincias'][substr((string) $ubigeo, 0, 4)] ?? null;
    }

    public static function distrito(?string $ubigeo): ?string
    {
        return self::catalogo()['distritos'][(string) $ubigeo] ?? null;
    }

    /** [{codigo, nombre}] de los departamentos. */
    public static function departamentos(): array
    {
        return array_map(
            fn ($codigo, $nombre) => ['codigo' => (string) $codigo, 'nombre' => $nombre],
            array_keys(self::catalogo()['departamentos']),
            self::catalogo()['departamentos']
        );
    }
}
