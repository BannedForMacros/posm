<?php

namespace App\Services;

use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Artículos listos para vender en el POS: precio, stock, familia, foto y cuánto se venden.
 *
 * Precio: el de la lista de la caja; si no tiene, el último al que se vendió. Solo si nunca se
 * vendió queda en null y el POS lo pide.
 */
final class CatalogoVenta
{
    /** Ventana, contada desde la última venta de la empresa, para "Más vendidos" y último precio. */
    private const DIAS_MAS_VENDIDOS = 60;
    private const DIAS_ULTIMO_PRECIO = 365;

    /** Unidades que se venden por medida: el POS pregunta la cantidad en lugar de sumar 1. */
    private const UNIDADES_POR_MEDIDA = ['KGM', 'GRM', 'LTR', 'MLT', 'MTR', 'CMT', 'GLL', 'ONZ', 'LBR'];

    public static function articulos(string $ruc, ?int $listaId, ?int $almacenId): Collection
    {
        $articulos = DB::table('articulos as a')
            ->leftJoin('unidadmedida as u', 'u.codunidad', '=', 'a.codunidad')
            ->where('a.ruc', $ruc)->where('a.estado', 1)
            ->orderBy('a.nombrearticulo')
            ->get(['a.codarticulo', 'a.codigo', 'a.nombrearticulo', 'a.codbarra', 'a.codunidad', 'a.codfamilia', 'a.foto', 'u.unidad', 'u.siglasunat']);

        $precios = $listaId
            ? DB::table('preciosunidadm')->where('lista_precios_id', $listaId)
                ->orderByDesc('pordefecto')->get(['codarticulo', 'codunidad', 'preciopublico'])->groupBy('codarticulo')
            : collect();
        $stock = $almacenId
            ? DB::table('inventario')->where('ruc', $ruc)->where('almacen_id', $almacenId)->pluck('stock', 'cod_articulo')
            : collect();
        $familias = DB::table('familia')->where('ruc', $ruc)->whereRaw('LENGTH(codfamilia) = 3')->pluck('familia', 'codfamilia');

        $ultimaVenta = self::ultimaVenta($ruc);
        $vendidos = $ultimaVenta ? self::vendidos($ruc, $ultimaVenta, self::DIAS_MAS_VENDIDOS) : collect();
        if ($ultimaVenta && $vendidos->count() < 20) {
            $vendidos = self::vendidos($ruc, $ultimaVenta, 365); // vende poco o acaba de reabrir
        }
        $ultimoPrecio = $ultimaVenta ? self::ultimosPrecios($ruc, $ultimaVenta) : collect();

        return $articulos->map(function ($a) use ($precios, $stock, $almacenId, $familias, $vendidos, $ultimoPrecio) {
            $filas = $precios->get($a->codarticulo, collect());
            $fila = $filas->firstWhere('codunidad', $a->codunidad) ?? $filas->first();
            $deLista = $fila && $fila->preciopublico !== null ? round((float) $fila->preciopublico, 2) : null;
            $deVenta = isset($ultimoPrecio[$a->codarticulo]) ? round((float) $ultimoPrecio[$a->codarticulo], 2) : null;
            $familia = trim((string) ($familias[$a->codfamilia] ?? ''));

            return [
                'codarticulo' => $a->codarticulo,
                'codigo' => $a->codigo ?: (string) $a->codarticulo,
                'nombre' => $a->nombrearticulo,
                'codbarra' => $a->codbarra,
                'codunidad' => $a->codunidad,
                'unidad' => $a->siglasunat ?: 'NIU',
                'unidad_nombre' => $a->unidad ?: 'unidad',
                'por_medida' => in_array($a->siglasunat, self::UNIDADES_POR_MEDIDA, true),
                'codfamilia' => $a->codfamilia, // aunque la familia no tenga nombre: las promociones la usan
                'familia' => $familia !== '' ? mb_convert_case(mb_strtolower($familia), MB_CASE_TITLE) : null,
                // Lleva el nombre del archivo para que el navegador no muestre una foto anterior.
                'foto' => $a->foto && str_starts_with($a->foto, 'articulos/')
                    ? "/api/articulos-manage/{$a->codarticulo}/foto?v=".substr(md5($a->foto), 0, 8) : null,
                'precio' => $deLista ?? $deVenta,
                'precio_origen' => $deLista !== null ? 'lista' : ($deVenta !== null ? 'ultima_venta' : null),
                'stock' => $almacenId ? (float) ($stock[$a->codarticulo] ?? 0) : null,
                'vendidos' => (float) ($vendidos[$a->codarticulo] ?? 0),
            ];
        })->values();
    }

    /**
     * Precio de catálogo de unos artículos: el mismo que ve la cajera en el POS.
     *
     * @return array<int, ?float>
     */
    public static function precios(string $ruc, ?int $listaId, array $codigos): array
    {
        $unidades = DB::table('articulos')->where('ruc', $ruc)->whereIn('codarticulo', $codigos)->pluck('codunidad', 'codarticulo');
        $filas = $listaId
            ? DB::table('preciosunidadm')->where('lista_precios_id', $listaId)->whereIn('codarticulo', $codigos)
                ->orderByDesc('pordefecto')->get(['codarticulo', 'codunidad', 'preciopublico'])->groupBy('codarticulo')
            : collect();
        $precios = [];
        foreach ($unidades as $cod => $unidad) {
            $f = $filas->get($cod, collect());
            $fila = $f->firstWhere('codunidad', $unidad) ?? $f->first();
            $precios[$cod] = $fila?->preciopublico !== null ? round((float) $fila->preciopublico, 2) : null;
        }

        $faltan = array_keys(array_filter($precios, fn ($p) => $p === null));
        if ($faltan && $ultimaVenta = self::ultimaVenta($ruc)) {
            foreach (self::ultimosPrecios($ruc, $ultimaVenta, $faltan) as $cod => $precio) {
                $precios[$cod] = round((float) $precio, 2);
            }
        }

        return $precios;
    }

    /** Fecha de la última venta. Una fecha futura mal digitada no debe vaciar la ventana. */
    private static function ultimaVenta(string $ruc): ?string
    {
        return DB::table('ventas')->where('RUCEMPRESA', $ruc)
            ->where('FEMI_VENTA', '<=', now()->format('Y-m-d').' 23:59:59')->max('FEMI_VENTA');
    }

    private static function lineasVendidas(string $ruc, string $ultimaVenta, int $dias)
    {
        $desde = date('Y-m-d', strtotime(substr($ultimaVenta, 0, 10)." -{$dias} days") ?: 0);

        return DB::table('ventas as v')
            ->join('ventasdetalle as d', fn ($j) => $j->on('d.COD_DOCUMENTO', '=', 'v.COD_DOCUMENTO')
                ->on('d.SERI_VENTA', '=', 'v.SERI_VENTA')->on('d.NUME_VENTA', '=', 'v.NUME_VENTA'))
            ->where('v.RUCEMPRESA', $ruc)
            ->where(fn ($q) => $q->where('d.RUCEMPRESA', $ruc)->orWhereNull('d.RUCEMPRESA'))
            ->where(fn ($q) => $q->whereNull('v.ESTA_VENTA')->orWhere('v.ESTA_VENTA', 1))
            ->where('v.FEMI_VENTA', '>=', $desde);
    }

    private static function vendidos(string $ruc, string $ultimaVenta, int $dias): Collection
    {
        return self::lineasVendidas($ruc, $ultimaVenta, $dias)
            ->groupBy('d.COD_ARTICULO')
            ->selectRaw('d."COD_ARTICULO" as cod, SUM(d."CANT_VENTASD") as cantidad')->pluck('cantidad', 'cod');
    }

    /** Una fila por artículo. El precio de una caja no sirve si hoy se vende por unidad. */
    private static function ultimosPrecios(string $ruc, string $ultimaVenta, ?array $codigos = null): Collection
    {
        $lineas = self::lineasVendidas($ruc, $ultimaVenta, self::DIAS_ULTIMO_PRECIO)
            ->join('articulos as a', fn ($j) => $j->on(DB::raw('CAST(a.codarticulo AS VARCHAR)'), '=', 'd.COD_ARTICULO')->where('a.ruc', $ruc))
            ->where('d.PUNI_VENTASD', '>', 0)
            ->whereNull('d.PRECIO_LISTA') // un precio cambiado para un cliente no es el nuevo precio
            ->when($codigos, fn ($q) => $q->whereIn('d.COD_ARTICULO', array_map('strval', $codigos)))
            ->whereRaw("(COALESCE(d.\"COD_UNIDADM\", '') = '' OR d.\"COD_UNIDADM\" = CAST(COALESCE(a.codunidad, 1) AS VARCHAR))")
            ->selectRaw('d."COD_ARTICULO" as cod, d."PUNI_VENTASD" as precio, ROW_NUMBER() OVER (PARTITION BY d."COD_ARTICULO"
                ORDER BY v."FEMI_VENTA" DESC, COALESCE(v."HORAEMISION", \'\') DESC) as orden');

        return DB::query()->fromSub($lineas, 'u')->where('orden', 1)->pluck('precio', 'cod');
    }
}
