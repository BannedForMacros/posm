<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;

/**
 * Código visible de los artículos: correlativo automático por empresa (1, 2, 3…) o libre.
 *
 * - El correlativo vive en `correlativos` (ruc, entidad='articulo', ultimo).
 * - Los códigos numéricos se comparan por su valor: "0001" y "1" son el mismo código.
 * - Si el siguiente número ya lo usa un código escrito a mano, se salta.
 */
final class CodigoArticulo
{
    public const ENTIDAD = 'articulo';

    /** "0001" => "1", "000" => "0"; null si el código no es solo dígitos. */
    public static function valorNumerico(?string $codigo): ?string
    {
        $codigo = trim((string) $codigo);
        if ($codigo === '' || ! ctype_digit($codigo)) {
            return null;
        }

        return ltrim($codigo, '0') === '' ? '0' : ltrim($codigo, '0');
    }

    /** Siguiente código sin reservarlo (para mostrarlo en el formulario). */
    public static function vistaPrevia(string $ruc): string
    {
        return (string) self::siguienteLibre($ruc, self::ultimo($ruc, false));
    }

    /** Reserva y devuelve el siguiente código. Llamar dentro de una transacción. */
    public static function reservar(string $ruc): string
    {
        $siguiente = self::siguienteLibre($ruc, self::ultimo($ruc, true));
        DB::table('correlativos')
            ->where('ruc', $ruc)->where('entidad', self::ENTIDAD)
            ->update(['ultimo' => $siguiente, 'updated_at' => now()]);

        return (string) $siguiente;
    }

    /** ¿Otro artículo de la empresa ya tiene este código (o uno numéricamente igual)? */
    public static function enUso(string $ruc, string $codigo, ?int $ignorarCodArticulo = null): bool
    {
        $codigo = mb_strtoupper(trim($codigo));
        $numero = self::valorNumerico($codigo);

        return self::codigosDeEmpresa($ruc, $ignorarCodArticulo)
            ->contains(fn ($c) => $numero !== null ? self::valorNumerico($c) === $numero : mb_strtoupper((string) $c) === $codigo);
    }

    /** Mayor N tal que 1..N están todos usados (inicialización del contador). */
    public static function tramoContinuo(string $ruc): int
    {
        $usados = self::numerosUsados($ruc);
        $n = 0;
        while (isset($usados[$n + 1])) {
            $n++;
        }

        return $n;
    }

    // ------------------------------------------------------------------------

    private static function ultimo(string $ruc, bool $bloquear): int
    {
        $query = DB::table('correlativos')->where('ruc', $ruc)->where('entidad', self::ENTIDAD);
        $fila = ($bloquear ? (clone $query)->lockForUpdate() : clone $query)->first();
        if ($fila) {
            return (int) $fila->ultimo;
        }

        $inicial = self::tramoContinuo($ruc);
        if ($bloquear) {
            DB::table('correlativos')->insertOrIgnore([
                'ruc' => $ruc, 'entidad' => self::ENTIDAD, 'ultimo' => $inicial,
                'created_at' => now(), 'updated_at' => now(),
            ]);

            return (int) $query->lockForUpdate()->value('ultimo');
        }

        return $inicial;
    }

    private static function siguienteLibre(string $ruc, int $ultimo): int
    {
        $usados = self::numerosUsados($ruc);
        $n = $ultimo + 1;
        while (isset($usados[$n])) {
            $n++;
        }

        return $n;
    }

    /** @return array<int, true> valores numéricos usados (hasta 18 dígitos) */
    private static function numerosUsados(string $ruc): array
    {
        return self::codigosDeEmpresa($ruc)
            ->map(fn ($c) => self::valorNumerico($c))
            ->filter(fn ($v) => $v !== null && strlen($v) <= 18)
            ->mapWithKeys(fn ($v) => [(int) $v => true])
            ->all();
    }

    private static function codigosDeEmpresa(string $ruc, ?int $ignorar = null)
    {
        return DB::table('articulos')->where('ruc', $ruc)->whereNotNull('codigo')
            ->when($ignorar, fn ($q) => $q->where('codarticulo', '<>', $ignorar))
            ->pluck('codigo');
    }
}
