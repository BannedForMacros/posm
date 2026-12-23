<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Kardex: todo cambio de stock deja un documento de almacén y mueve `inventario` en la misma transacción.
 *
 * Regla: stock actual = stock inicial + ingresos − salidas. La historia no se reescribe: corregir o
 * eliminar una compra agrega un documento por la diferencia, así cada saldo del pasado sigue siendo cierto.
 *
 * Orden de bloqueo: compra → inventario por (almacén, artículo), el mismo de las ventas.
 */
final class Kardex
{
    public const INGRESO = 'INGRESO';
    public const SALIDA = 'SALIDA';

    public const COMPRA = 'Compra';
    public const DEVOLUCION_PROVEEDOR = 'Devolución a proveedor';
    public const CORRECCION = 'Corrección de compra';
    public const ELIMINADA = 'Compra eliminada';

    /** tipo_documento.id de la nota de crédito: la mercadería regresa al proveedor, o sea sale. */
    public const NOTA_CREDITO = 5;

    /**
     * Registra un movimiento y ajusta el stock.
     *
     * @param  iterable<array{cod_articulo:int, cantidad:float, precio:float}>  $lineas  cantidad con signo: + entra, − sale
     */
    public static function mover(string $ruc, int $almacen, ?int $userId, string $operacion, iterable $lineas, ?int $compraId = null, ?string $referencia = null): void
    {
        $ahora = now();
        $lineas = collect($lineas)->filter(fn ($l) => round((float) $l['cantidad'], 4) != 0.0);

        foreach ($lineas->groupBy(fn ($l) => $l['cantidad'] > 0 ? self::INGRESO : self::SALIDA) as $tipo => $grupo) {
            $doc = DB::table('warehouse_document')->insertGetId([
                'ruc' => $ruc, 'almacen_id' => $almacen, 'facturacion_id' => $compraId, 'user_id' => $userId,
                'operacion_id' => self::operacion($operacion, $tipo), 'tipo_movimiento' => $tipo, 'referencia' => $referencia,
                'fecha' => $ahora, 'estado' => 1, 'created_at' => $ahora, 'updated_at' => $ahora,
            ]);
            DB::table('warehouse_document_detail')->insert($grupo->map(fn ($l) => [
                'warehouse_document_id' => $doc, 'cod_articulo' => $l['cod_articulo'], 'cantidad' => abs(round((float) $l['cantidad'], 4)),
                'precio_unitario' => $l['precio'], 'costo' => 0, 'estado' => 1, 'created_at' => $ahora, 'updated_at' => $ahora,
            ])->values()->all());
        }

        // Una sentencia por artículo y siempre en el mismo orden: dos personas a la vez no se bloquean ni pierden una suma.
        foreach ($lineas->groupBy('cod_articulo')->map(fn ($g) => round($g->sum('cantidad'), 4))->sortKeys() as $codigo => $cantidad) {
            DB::statement(
                'INSERT INTO inventario (ruc, almacen_id, cod_articulo, stock, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)
                 ON CONFLICT (ruc, almacen_id, cod_articulo) DO UPDATE SET stock = inventario.stock + excluded.stock, updated_at = excluded.updated_at',
                [$ruc, $almacen, $codigo, $cantidad, $ahora, $ahora]
            );
        }
    }

    /** Primer ingreso de una compra (o la salida de una nota de crédito). Un detalle por línea del comprobante. */
    public static function registrarCompra(object $compra, User $user, bool $permitirNegativo = false): void
    {
        $signo = self::signo($compra);
        $lineas = DB::table('detallefacturacion')->where('facturacion_id', $compra->id)->where('estado', 1)->orderBy('id')->get()
            ->map(fn ($d) => ['cod_articulo' => (int) $d->cod_articulo, 'cantidad' => $signo * (float) $d->cantidad, 'precio' => (float) $d->precio_unitario]);
        self::exigirStock($user->ruc, (int) $compra->almacen_id, self::porArticulo($lineas), $permitirNegativo);
        self::mover($user->ruc, (int) $compra->almacen_id, $user->id, $signo > 0 ? self::COMPRA : self::DEVOLUCION_PROVEEDOR, $lineas, (int) $compra->id, self::referencia($compra));
    }

    /**
     * Deja el stock como dice la compra tal como está ahora: compara lo que ya movió con lo que debería
     * haber movido y registra solo la diferencia. Sirve para editar, eliminar o cambiar una línea.
     *
     * @return bool false si la compra nunca movió stock (se registró sin almacén): no hay nada que corregir.
     */
    public static function sincronizarCompra(int $compraId, User $user, bool $permitirNegativo = false): bool
    {
        $compra = DB::table('facturacion')->where('id', $compraId)->lockForUpdate()->first();
        $aplicado = DB::table('warehouse_document as w')->join('warehouse_document_detail as d', 'd.warehouse_document_id', '=', 'w.id')
            ->where('w.facturacion_id', $compraId)->where('w.ruc', $user->ruc)->where('w.estado', 1)->where('d.estado', 1)
            ->groupBy('w.almacen_id', 'd.cod_articulo')->orderBy('w.almacen_id')
            ->selectRaw("w.almacen_id, d.cod_articulo, SUM(CASE WHEN w.tipo_movimiento = 'INGRESO' THEN d.cantidad ELSE -d.cantidad END) AS cantidad, MAX(d.precio_unitario) AS precio")->get();
        if ($aplicado->isEmpty()) {
            return false;
        }

        $vigente = (int) $compra->estado === 1;
        $almacen = (int) ($compra->almacen_id ?? $aplicado->first()->almacen_id);
        $lineas = $vigente ? DB::table('detallefacturacion')->where('facturacion_id', $compraId)->where('estado', 1)->orderBy('id')->get() : collect();
        $precios = $lineas->pluck('precio_unitario', 'cod_articulo');

        $diferencia = []; // [almacén][artículo] => cantidad con signo
        foreach ($lineas as $l) {
            $diferencia[$almacen][(int) $l->cod_articulo] = ($diferencia[$almacen][(int) $l->cod_articulo] ?? 0) + self::signo($compra) * (float) $l->cantidad;
        }
        foreach ($aplicado as $a) {
            $diferencia[(int) $a->almacen_id][(int) $a->cod_articulo] = ($diferencia[(int) $a->almacen_id][(int) $a->cod_articulo] ?? 0) - (float) $a->cantidad;
        }

        ksort($diferencia);
        foreach ($diferencia as $almacenId => $cantidades) {
            $cantidades = array_filter(array_map(fn ($c) => round($c, 4), $cantidades), fn ($c) => $c != 0.0);
            self::exigirStock($user->ruc, $almacenId, $cantidades, $permitirNegativo);
            self::mover($user->ruc, $almacenId, $user->id, $vigente ? self::CORRECCION : self::ELIMINADA, array_map(
                fn ($codigo, $cantidad) => ['cod_articulo' => $codigo, 'cantidad' => $cantidad, 'precio' => (float) ($precios[$codigo] ?? $aplicado->firstWhere('cod_articulo', $codigo)?->precio ?? 0)],
                array_keys($cantidades), $cantidades
            ), $compraId, self::referencia($compra));
        }

        // El costo corregido vale también para lo que ya ingresó con esa compra.
        foreach ($precios as $codigo => $precio) {
            if ($lineas->where('cod_articulo', $codigo)->count() > 1) {
                continue; // el mismo artículo a dos costos: cada línea conserva el suyo
            }
            DB::table('warehouse_document_detail')->where('cod_articulo', $codigo)
                ->whereIn('warehouse_document_id', DB::table('warehouse_document')->where('facturacion_id', $compraId)->select('id'))
                ->where('precio_unitario', '<>', $precio)->update(['precio_unitario' => $precio, 'updated_at' => now()]);
        }

        return true;
    }

    /**
     * Historia de un artículo en un almacén, de lo último a lo primero, con el saldo que quedó tras cada movimiento.
     */
    public static function historia(string $ruc, int $almacen, int $articulo, ?string $desde, ?string $hasta, int $pagina, int $porPagina = 50): array
    {
        $inicial = DB::table('inventario_inicial')->where('ruc', $ruc)->where('almacen_id', $almacen)->where('cod_articulo', $articulo)->orderBy('id')->first();
        $base = round((float) ($inicial?->stock_inicial ?? 0), 4);
        $conSigno = "CASE w.tipo_movimiento WHEN 'INGRESO' THEN d.cantidad WHEN 'SALIDA' THEN -d.cantidad ELSE 0 END";
        $movimientos = fn () => DB::table('warehouse_document_detail as d')->join('warehouse_document as w', 'w.id', '=', 'd.warehouse_document_id')
            ->where('w.ruc', $ruc)->where('w.almacen_id', $almacen)->where('d.cod_articulo', $articulo)->where('w.estado', 1)->where('d.estado', 1);

        $antes = $desde ? (float) $movimientos()->where('w.fecha', '<', "{$desde} 00:00:00")->selectRaw("COALESCE(SUM({$conSigno}), 0) AS n")->value('n') : 0.0;
        $rango = fn ($q, $campo) => $q->when($desde, fn ($q) => $q->where($campo, '>=', "{$desde} 00:00:00"))->when($hasta, fn ($q) => $q->where($campo, '<=', "{$hasta} 23:59:59"));
        $totales = $rango($movimientos(), 'w.fecha')->selectRaw("COUNT(*) AS filas,
            COALESCE(SUM(CASE WHEN w.tipo_movimiento = 'INGRESO' THEN d.cantidad ELSE 0 END), 0) AS entro,
            COALESCE(SUM(CASE WHEN w.tipo_movimiento = 'SALIDA' THEN d.cantidad ELSE 0 END), 0) AS salio")->first();
        $calculado = round($base + (float) $movimientos()->selectRaw("COALESCE(SUM({$conSigno}), 0) AS n")->value('n'), 4);
        $stock = round((float) DB::table('inventario')->where('ruc', $ruc)->where('almacen_id', $almacen)->where('cod_articulo', $articulo)->value('stock'), 4);

        // El saldo se acumula sobre toda la historia; recién después se filtra por fecha y página.
        $conSaldo = $movimientos()->leftJoin('operacion as o', 'o.id', '=', 'w.operacion_id')->leftJoin('users as u', 'u.id', '=', 'w.user_id')
            ->selectRaw("d.id, w.id AS documento_id, w.fecha, w.tipo_movimiento, w.referencia, w.facturacion_id, o.descripcion AS operacion, u.name AS usuario,
                d.cantidad, d.precio_unitario, SUM({$conSigno}) OVER (ORDER BY w.fecha, d.id) AS acumulado");
        $filas = $rango(DB::query()->fromSub($conSaldo, 'k'), 'fecha')->orderByDesc('fecha')->orderByDesc('id')->forPage($pagina, $porPagina)->get();

        return [
            'stock_inicial' => $base,
            'inicial_en' => $inicial?->created_at,
            'saldo_anterior' => round($base + $antes, 4),
            'entro' => round((float) $totales->entro, 4),
            'salio' => round((float) $totales->salio, 4),
            'saldo_final' => round($base + $antes + $totales->entro - $totales->salio, 4),
            'stock' => $stock,
            'calculado' => $calculado,
            'cuadra' => abs($stock - $calculado) < 0.0001,
            'total' => (int) $totales->filas,
            'hay_mas' => $totales->filas > $pagina * $porPagina,
            'movimientos' => $filas->map(fn ($m) => [
                'id' => $m->id, 'documento_id' => $m->documento_id, 'fecha' => $m->fecha, 'tipo_movimiento' => $m->tipo_movimiento,
                'operacion' => $m->operacion, 'referencia' => $m->referencia, 'usuario' => $m->usuario,
                'cantidad' => round((float) $m->cantidad, 4), 'precio' => (float) $m->precio_unitario, 'saldo' => round($base + (float) $m->acumulado, 4),
            ])->all(),
        ];
    }

    public static function referencia(object $compra): string
    {
        $tipo = DB::table('tipo_documento')->where('id', $compra->tipo_documento)->value('descripcion') ?? 'Compra';

        return mb_substr(trim("{$tipo} {$compra->num_serie}-{$compra->num_documento}"), 0, 120);
    }

    private static function signo(object $compra): int
    {
        return (int) $compra->tipo_documento === self::NOTA_CREDITO ? -1 : 1;
    }

    /** @return array<int, float> */
    private static function porArticulo(Collection $lineas): array
    {
        return $lineas->groupBy('cod_articulo')->map(fn ($g) => round($g->sum('cantidad'), 4))->all();
    }

    /**
     * Bloquea el stock de todos los artículos que se van a mover y avisa si alguno quedaría en negativo:
     * casi siempre es que ya se vendió. Bloquear solo los que bajan cruzaba a dos personas (deadlock).
     */
    private static function exigirStock(string $ruc, int $almacen, array $cantidades, bool $permitirNegativo): void
    {
        ksort($cantidades);
        // Crea la fila que falte y la bloquea, de a una y en orden.
        foreach (array_keys($cantidades) as $codigo) {
            DB::statement(
                'INSERT INTO inventario (ruc, almacen_id, cod_articulo, stock, created_at, updated_at) VALUES (?, ?, ?, 0, ?, ?)
                 ON CONFLICT (ruc, almacen_id, cod_articulo) DO UPDATE SET stock = inventario.stock',
                [$ruc, $almacen, $codigo, now(), now()]
            );
        }
        $bajan = collect($cantidades)->filter(fn ($c) => $c < 0);
        if ($permitirNegativo || $bajan->isEmpty()) {
            return;
        }
        $stock = DB::table('inventario')->where('ruc', $ruc)->where('almacen_id', $almacen)->whereIn('cod_articulo', $bajan->keys())->pluck('stock', 'cod_articulo');
        $faltan = $bajan->map(fn ($c, $codigo) => round((float) ($stock[$codigo] ?? 0) + $c, 4))->filter(fn ($queda) => $queda < 0);
        if ($faltan->isEmpty()) {
            return;
        }
        $nombres = DB::table('articulos')->whereIn('codarticulo', $faltan->keys())->pluck('nombrearticulo', 'codarticulo');
        $lista = $faltan->take(5)->map(fn ($queda, $codigo) => ($nombres[$codigo] ?? "Artículo {$codigo}").' quedaría en '.self::numero($queda));
        throw ValidationException::withMessages(['stock_negativo' => $lista->implode('; ').($faltan->count() > 5 ? '; y '.($faltan->count() - 5).' más' : '').'.']);
    }

    private static function numero(float $n): string
    {
        return str_replace('-', '−', rtrim(rtrim(number_format($n, 4, '.', ''), '0'), '.'));
    }

    private static function operacion(string $descripcion, string $tipo): int
    {
        $movimiento = $tipo === self::INGRESO ? 'ENTRADA' : 'SALIDA';
        $id = DB::table('operacion')->where('descripcion', $descripcion)->where('tipo_movimiento', $movimiento)->orderBy('id')->value('id');

        return (int) ($id ?? DB::table('operacion')->insertGetId([
            'descripcion' => $descripcion, 'tipo_movimiento' => $movimiento, 'cod_sunat' => '99', 'estado' => 1, 'created_at' => now(), 'updated_at' => now(),
        ]));
    }
}
