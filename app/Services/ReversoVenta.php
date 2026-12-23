<?php

namespace App\Services;

use App\Models\CajaMovimiento;
use App\Models\CajaTurno;
use App\Models\User;
use App\Models\WarehouseDocument;
use App\Models\WarehouseDocumentDetail;
use App\Support\DescuentosVenta;
use App\Support\TipoComprobante;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Deshacer una venta: anularla entera o devolver parte de ella.
 *
 * Dinero: si el turno de la venta sigue abierto, anularla basta (el arqueo no cuenta las anuladas).
 * Si ese turno ya cerró, el efectivo sale del turno abierto de quien anula, como retiro. Una
 * devolución no cambia la venta: su efectivo siempre es un retiro del turno abierto.
 *
 * Orden de bloqueo, el mismo de la venta y del cierre: turnos → venta → cuenta por cobrar →
 * correlativo → inventario por código de artículo.
 */
final class ReversoVenta
{
    private const OPERACION = 'Devolución de venta';
    private const VENTANA_DOBLE_CLIC = 60; // segundos

    // ------------------------------------------------------------------ Consultas

    public static function buscar(string $ruc, string $cod, string $serie, string $numero, bool $bloquear = false): ?object
    {
        return DB::table('ventas')->where('RUCEMPRESA', $ruc)->where('COD_DOCUMENTO', $cod)
            ->where('SERI_VENTA', $serie)->where('NUME_VENTA', $numero)
            ->when($bloquear, fn ($q) => $q->lockForUpdate())->first();
    }

    public static function estaAnulada(object $venta): bool
    {
        return $venta->ESTA_VENTA !== null && (int) $venta->ESTA_VENTA === 0;
    }

    public static function referencia(object $venta): string
    {
        return "{$venta->SERI_VENTA}-{$venta->NUME_VENTA}";
    }

    /**
     * Líneas con lo que de verdad se cobró por cada una (en céntimos: suman exactamente el total
     * de la venta) y lo ya devuelto.
     *
     * @return Collection<int, object>
     */
    public static function lineas(object $venta): Collection
    {
        $filas = self::delComprobante('ventasdetalle', 'NUME_VENTA', $venta)->orderBy('ID_VENTASD')->get();
        $articulos = DB::table('articulos')->where('ruc', $venta->RUCEMPRESA)
            ->whereIn('codarticulo', $filas->pluck('COD_ARTICULO')->filter(fn ($c) => ctype_digit((string) $c) && strlen($c) <= 9)->map(fn ($c) => (int) $c)->unique())
            ->pluck('nombrearticulo', 'codarticulo');
        $devuelto = DB::table('devolucion_detalle as dd')->join('devoluciones as d', 'd.id', '=', 'dd.devolucion_id')
            ->where('d.ruc', $venta->RUCEMPRESA)->where('d.cod_documento', $venta->COD_DOCUMENTO)
            ->where('d.serie', $venta->SERI_VENTA)->where('d.numero_venta', $venta->NUME_VENTA)
            ->groupBy('dd.item')->selectRaw('dd.item, SUM(dd.cantidad) as cantidad, SUM(dd.monto) as monto')->get()->keyBy('item');

        $lineas = $filas->map(function ($f) use ($articulos, $devuelto) {
            $cantidad = round((float) $f->CANT_VENTASD, 4);
            $bruto = DescuentosVenta::centimos($cantidad * (float) $f->PUNI_VENTASD);
            $codigo = $articulos->has((int) $f->COD_ARTICULO) && ctype_digit((string) $f->COD_ARTICULO) ? (int) $f->COD_ARTICULO : null;
            $previo = $devuelto->get((int) $f->ID_VENTASD);

            return (object) [
                'item' => (int) $f->ID_VENTASD,
                'cod_articulo' => $codigo, // null: el artículo ya no está en el catálogo
                'nombre' => ($codigo ? $articulos[$codigo] : null) ?: 'Artículo '.($f->CODIGOARTINTERNO ?: $f->COD_ARTICULO),
                'unidad' => $f->UNIDADMEDIDA,
                'cantidad' => $cantidad,
                'precio' => (float) $f->PUNI_VENTASD,
                'precio_lista' => $f->PRECIO_LISTA !== null ? (float) $f->PRECIO_LISTA : null,
                'promocion' => $f->PROMOCION,
                'bruto' => $bruto,
                'neto' => $f->TIMP_VENTASD !== null ? DescuentosVenta::centimos($f->TIMP_VENTASD) : max(0, $bruto - DescuentosVenta::centimos($f->TDESC_VENTASD)),
                'devuelto' => round((float) ($previo->cantidad ?? 0), 4),
                'monto_devuelto' => DescuentosVenta::centimos($previo->monto ?? 0),
            ];
        });

        // Una venta antigua puede tener líneas que no suman su total: manda el total cobrado.
        $suma = (int) $lineas->sum('neto');
        $total = $venta->TOTAL_VENTA === null ? $suma : DescuentosVenta::centimos($venta->TOTAL_VENTA);
        if ($suma > 0 && $suma !== $total) {
            $acumulado = $repartido = 0;
            foreach ($lineas as $l) {
                $acumulado += $l->neto;
                $hasta = intdiv(2 * $total * $acumulado + $suma, 2 * $suma);
                $l->neto = $hasta - $repartido;
                $repartido = $hasta;
            }
        }

        return $lineas;
    }

    /** Pagos de la venta: [{forma_pago_id, forma, efectivo, credito, monto, referencia}]. */
    public static function pagos(object $venta): Collection
    {
        $formas = DB::table('maestroformapago')->get()->keyBy(fn ($f) => (string) $f->codformapago);

        return self::delComprobante('ventaformapago', 'NUME_VENTAS', $venta)->get()->map(function ($p) use ($formas) {
            $forma = $formas->get((string) $p->ID_FPAGO);

            return (object) [
                'forma_pago_id' => (int) $p->ID_FPAGO,
                'forma' => $forma ? self::titulo($forma->descripcion) : "Forma {$p->ID_FPAGO}",
                'efectivo' => $forma && self::esEfectivo($forma->descripcion),
                'credito' => (bool) ($forma->tipocredito ?? false),
                'monto' => round((float) $p->TMONT_FORMAP, 2),
                'referencia' => $p->NUM_FORMAP ?: null,
            ];
        });
    }

    /** Formas con las que se puede devolver dinero (el crédito no es dinero). */
    public static function formasDeDevolucion(): Collection
    {
        return DB::table('maestroformapago')
            ->where(fn ($q) => $q->whereNull('estado')->orWhere('estado', true))
            ->where(fn ($q) => $q->whereNull('tipocredito')->orWhere('tipocredito', false))
            ->orderBy('codformapago')->get(['codformapago', 'descripcion'])
            ->map(fn ($f) => ['id' => (int) $f->codformapago, 'descripcion' => self::titulo($f->descripcion), 'efectivo' => self::esEfectivo($f->descripcion)]);
    }

    public static function cuenta(object $venta, bool $bloquear = false): ?object
    {
        return DB::table('cuentas_cobrar')->where('ruc', $venta->RUCEMPRESA)->where('cod_documento', $venta->COD_DOCUMENTO)
            ->where('serie', $venta->SERI_VENTA)->where('numero', $venta->NUME_VENTA)
            ->when($bloquear, fn ($q) => $q->lockForUpdate())->first();
    }

    public static function devoluciones(object $venta): Collection
    {
        return DB::table('devoluciones')->where('ruc', $venta->RUCEMPRESA)->where('cod_documento', $venta->COD_DOCUMENTO)
            ->where('serie', $venta->SERI_VENTA)->where('numero_venta', $venta->NUME_VENTA)->orderBy('id')->get();
    }

    /** Efectivo que hay que entregar si se anula. Sin pagos registrados se asume efectivo. */
    public static function efectivoDe(object $venta, ?object $cuenta): float
    {
        $pagos = self::pagos($venta);
        $total = round((float) $venta->TOTAL_VENTA, 2);

        return $pagos->isEmpty() ? max(0, round($total - (float) ($cuenta->monto ?? 0), 2)) : min($total, round($pagos->where('efectivo', true)->sum('monto'), 2));
    }

    public static function motivoNoAnulable(object $venta, ?object $cuenta): ?string
    {
        return match (true) {
            self::estaAnulada($venta) => 'Esta venta ya está anulada.',
            filled($venta->ESTADOENVIOSUNAT) => 'Este comprobante ya se envió a SUNAT. Se corrige con una nota de crédito.',
            self::devoluciones($venta)->isNotEmpty() => 'Esta venta ya tiene una devolución. Devuelve lo que falte en vez de anularla.',
            self::cobrado($cuenta) > 0 => 'El cliente ya pagó S/ '.number_format(self::cobrado($cuenta), 2).' de este crédito. Registra una devolución en vez de anularla.',
            default => null,
        };
    }

    public static function motivoNoRetornable(object $venta, Collection $lineas): ?string
    {
        return match (true) {
            self::estaAnulada($venta) => 'Esta venta está anulada.',
            filled($venta->ESTADOENVIOSUNAT) => 'Este comprobante ya se envió a SUNAT. Se corrige con una nota de crédito.',
            $lineas->isEmpty() => 'Esta venta no tiene el detalle de sus productos.',
            $lineas->every(fn ($l) => self::porDevolver($l) <= 0) => 'Ya se devolvió todo lo de esta venta.',
            default => null,
        };
    }

    public static function cobrado(?object $cuenta): float
    {
        return $cuenta ? round((float) DB::table('cobranzas')->where('cuenta_id', $cuenta->id)->sum('monto'), 2) : 0.0;
    }

    public static function turnoDe(object $venta): ?CajaTurno
    {
        $id = trim((string) $venta->cierre_caja);

        return ctype_digit($id) && strlen($id) < 19 ? CajaTurno::where('ruc', $venta->RUCEMPRESA)->find((int) $id) : null;
    }

    // ------------------------------------------------------------------ Anular

    /** @return array{venta: object, repetida: bool, avisos: string[]} */
    public static function anular(User $user, object $venta, string $motivo, ?string $pin): array
    {
        if (self::esDobleClic($user, $venta, $motivo)) {
            return ['venta' => $venta, 'repetida' => true, 'avisos' => []];
        }
        self::rechazarSi(self::motivoNoAnulable($venta, self::cuenta($venta)));

        $nombre = TipoComprobante::nombre($venta->COD_DOCUMENTO).' '.self::referencia($venta);
        $autoriza = Autorizador::exigir($user, ["Anular {$nombre} por ".self::soles($venta->TOTAL_VENTA)], $pin);

        return DB::transaction(function () use ($user, $venta, $motivo, $autoriza, $nombre) {
            [$propio, $actual] = self::bloquearTurnos($user, $venta);
            $venta = self::buscar($venta->RUCEMPRESA, $venta->COD_DOCUMENTO, $venta->SERI_VENTA, $venta->NUME_VENTA, true);
            $cuenta = self::cuenta($venta, true);
            if (self::esDobleClic($user, $venta, $motivo)) {
                return ['venta' => $venta, 'repetida' => true, 'avisos' => []];
            }
            self::rechazarSi(self::motivoNoAnulable($venta, $cuenta));

            $efectivo = self::efectivoDe($venta, $cuenta);
            $enSuTurno = $propio?->estado === CajaTurno::ABIERTO;
            $turno = $enSuTurno ? $propio : $actual;
            if ($efectivo > 0) {
                if (! $turno) {
                    throw ValidationException::withMessages(['turno' => 'El turno de esta venta ya cerró. Abre tu caja para devolver '.self::soles($efectivo).' en efectivo.']);
                }
                self::exigirEfectivo($turno, $user, $efectivo);
                if (! $enSuTurno) {
                    self::retirar($turno, $user, $efectivo, "Anulación de {$nombre}", 'anulacion', self::referencia($venta));
                }
            }

            $ahora = now();
            self::delComprobante('ventas', 'NUME_VENTA', $venta)->update(['ESTA_VENTA' => 0]);
            DB::table('ventas_anuladas')->insert([
                'ruc' => $venta->RUCEMPRESA, 'cod_documento' => $venta->COD_DOCUMENTO, 'serie' => $venta->SERI_VENTA, 'numero' => $venta->NUME_VENTA,
                'total' => round((float) $venta->TOTAL_VENTA, 2), 'efectivo_devuelto' => $efectivo, 'motivo' => $motivo,
                'user_id' => $user->id, 'autorizado_por' => $autoriza, 'caja_turno_id' => $turno?->id, 'created_at' => $ahora, 'updated_at' => $ahora,
            ]);
            if ($cuenta) {
                DB::table('cuentas_cobrar')->where('id', $cuenta->id)->update(['estado' => 'anulada', 'saldo' => 0, 'updated_at' => $ahora]);
            }
            Autorizador::registrar($user, $autoriza, 'anulacion', "Anuló {$nombre} por ".self::soles($venta->TOTAL_VENTA).": {$motivo}", self::referencia($venta));
            $avisos = self::reponerStock($user, $venta, self::lineas($venta)->map(fn ($l) => [$l, $l->cantidad]));

            return ['venta' => $venta, 'repetida' => false, 'avisos' => $avisos];
        }, 3);
    }

    /** El mismo usuario anulando lo mismo hace un momento: es la misma orden, no un error. */
    private static function esDobleClic(User $user, object $venta, string $motivo): bool
    {
        return self::estaAnulada($venta) && DB::table('ventas_anuladas')
            ->where('ruc', $venta->RUCEMPRESA)->where('cod_documento', $venta->COD_DOCUMENTO)->where('serie', $venta->SERI_VENTA)->where('numero', $venta->NUME_VENTA)
            ->where('user_id', $user->id)->where('motivo', $motivo)
            ->where('created_at', '>=', now()->subSeconds(self::VENTANA_DOBLE_CLIC))->exists();
    }

    // ------------------------------------------------------------------ Devolver

    /**
     * @param  array{motivo:string, forma_pago_id:?int, items:array<int, array{item:int, cantidad:float}>, clave:string, pin:?string}  $datos
     * @return array{id:int, repetida:bool, avisos:string[]}
     */
    public static function devolver(User $user, object $venta, array $datos): array
    {
        if ($previa = self::devolucionDeClave($venta, $datos)) {
            return ['id' => $previa, 'repetida' => true, 'avisos' => []];
        }
        $calculo = self::calcular($venta, $datos);
        $nombre = TipoComprobante::nombre($venta->COD_DOCUMENTO).' '.self::referencia($venta);
        $como = self::comoSeDevuelve($venta, $datos['forma_pago_id'] ?? null, $calculo['total'] - $calculo['aplicado']);
        $autoriza = Autorizador::exigir($user, ['Devolver '.self::soles($calculo['total'] / 100)." de {$nombre}{$como}"], $datos['pin'] ?? null);

        try {
            return DB::transaction(function () use ($user, $venta, $datos, $autoriza, $nombre, $como) {
                [, $turno] = self::bloquearTurnos($user, $venta);
                $venta = self::buscar($venta->RUCEMPRESA, $venta->COD_DOCUMENTO, $venta->SERI_VENTA, $venta->NUME_VENTA, true);
                $cuenta = self::cuenta($venta, true);
                if ($previa = self::devolucionDeClave($venta, $datos)) {
                    return ['id' => $previa, 'repetida' => true, 'avisos' => []];
                }
                $calculo = self::calcular($venta, $datos, $cuenta);
                $aplicado = $calculo['aplicado'] / 100;
                $reembolso = ($calculo['total'] - $calculo['aplicado']) / 100;
                $ahora = now();

                $forma = null;
                if ($reembolso > 0) {
                    $forma = self::formasDeDevolucion()->firstWhere('id', $datos['forma_pago_id'] ?? null);
                    if (! $forma) {
                        throw ValidationException::withMessages(['forma_pago_id' => 'Elige cómo devuelves el dinero.']);
                    }
                    if (! $turno) {
                        throw ValidationException::withMessages(['turno' => 'Abre tu caja para devolver '.self::soles($reembolso).'.']);
                    }
                }

                $numero = self::siguienteNumero($venta->RUCEMPRESA);
                if ($forma && $forma['efectivo']) {
                    self::exigirEfectivo($turno, $user, $reembolso);
                    self::retirar($turno, $user, $reembolso, "Devolución {$numero} de {$nombre}", 'devolucion', self::referencia($venta));
                }
                if ($cuenta && $aplicado > 0) {
                    $saldo = round((float) $cuenta->saldo - $aplicado, 2);
                    DB::table('cuentas_cobrar')->where('id', $cuenta->id)->update([
                        // Sin deuda porque se devolvió todo no es lo mismo que pagada.
                        'saldo' => $saldo, 'updated_at' => $ahora,
                        'estado' => $saldo > 0 ? 'pendiente' : (self::cobrado($cuenta) > 0 ? 'pagada' : 'anulada'),
                    ]);
                }

                $id = DB::table('devoluciones')->insertGetId([
                    'ruc' => $venta->RUCEMPRESA, 'numero' => $numero, 'cod_documento' => $venta->COD_DOCUMENTO, 'serie' => $venta->SERI_VENTA,
                    'numero_venta' => $venta->NUME_VENTA, 'total' => $calculo['total'] / 100, 'forma_pago_id' => $forma['id'] ?? null,
                    'aplicado_credito' => $aplicado, 'motivo' => $datos['motivo'], 'user_id' => $user->id, 'autorizado_por' => $autoriza,
                    'caja_turno_id' => $turno?->id, 'clave' => $datos['clave'], 'created_at' => $ahora, 'updated_at' => $ahora,
                ]);
                DB::table('devolucion_detalle')->insert(array_map(fn ($d) => [
                    'devolucion_id' => $id, 'item' => $d['linea']->item,
                    'cod_articulo' => $d['linea']->cod_articulo ?? 0, 'cantidad' => $d['cantidad'], 'monto' => $d['monto'] / 100,
                ], $calculo['detalle']));
                Autorizador::registrar($user, $autoriza, 'devolucion', "Devolución {$numero} de {$nombre} por ".self::soles($calculo['total'] / 100)."{$como}: {$datos['motivo']}", self::referencia($venta));
                $avisos = self::reponerStock($user, $venta, collect($calculo['detalle'])->map(fn ($d) => [$d['linea'], $d['cantidad']]));

                return ['id' => $id, 'repetida' => false, 'avisos' => $avisos];
            }, 3);
        } catch (UniqueConstraintViolationException $e) {
            // La misma clave llegó dos veces a la vez: vale la primera.
            $previa = self::devolucionDeClave($venta, $datos) ?? throw $e;

            return ['id' => $previa, 'repetida' => true, 'avisos' => []];
        }
    }

    /** " en Efectivo (se pagó con Tarjeta)": quien autoriza ve si sale por otra vía que la del pago. */
    private static function comoSeDevuelve(object $venta, ?int $formaId, int $reembolso): string
    {
        $formas = self::formasDeDevolucion();
        if ($reembolso <= 0 || ! ($forma = $formas->firstWhere('id', $formaId))) {
            return '';
        }
        $pagos = self::delComprobante('ventaformapago', 'NUME_VENTAS', $venta)->where('TMONT_FORMAP', '>', 0)->pluck('ID_FPAGO')->map(fn ($id) => (int) $id)->unique();
        $otras = $pagos->reject(fn ($id) => $id === (int) $forma['id'])
            ->map(fn ($id) => $formas->firstWhere('id', $id)['descripcion'] ?? null)->filter();

        return " en {$forma['descripcion']}".($otras->isNotEmpty() && ! $pagos->contains((int) $forma['id']) ? ' (se pagó con '.$otras->implode(' y ').')' : '');
    }

    /**
     * Cuánto se devuelve por cada línea, en céntimos. Se calcula sobre lo acumulado, así devolver
     * de a pocos termina sumando exactamente lo cobrado.
     *
     * @return array{detalle: array<int, array{linea:object, cantidad:float, monto:int}>, total:int, aplicado:int}
     */
    private static function calcular(object $venta, array $datos, ?object $cuenta = null): array
    {
        $lineas = self::lineas($venta);
        self::rechazarSi(self::motivoNoRetornable($venta, $lineas));

        $detalle = [];
        foreach ($datos['items'] as $i => $pedido) {
            $linea = $lineas->firstWhere('item', (int) $pedido['item']);
            if (! $linea) {
                throw ValidationException::withMessages(["items.{$i}.item" => 'Ese producto no es de esta venta.']);
            }
            $cantidad = round((float) $pedido['cantidad'], 4);
            $queda = self::porDevolver($linea);
            if ($cantidad > $queda) {
                throw ValidationException::withMessages(["items.{$i}.cantidad" => $queda > 0
                    ? "De {$linea->nombre} solo puedes devolver ".self::cantidad($queda).'.'
                    : "{$linea->nombre} ya se devolvió por completo."]);
            }
            $detalle[] = ['linea' => $linea, 'cantidad' => $cantidad, 'monto' => self::montoDe($linea, $cantidad)];
        }
        $total = array_sum(array_column($detalle, 'monto'));
        $cuenta ??= self::cuenta($venta);
        $saldo = $cuenta?->estado === 'pendiente' ? DescuentosVenta::centimos($cuenta->saldo) : 0;

        return ['detalle' => $detalle, 'total' => $total, 'aplicado' => min($total, $saldo)];
    }

    private static function montoDe(object $linea, float $cantidad): int
    {
        $hasta = round($linea->devuelto + $cantidad, 4);

        return max(0, ($hasta >= $linea->cantidad ? $linea->neto : (int) round(round($linea->neto * $hasta / $linea->cantidad, 6))) - $linea->monto_devuelto);
    }

    public static function porDevolver(object $linea): float
    {
        return max(0.0, round($linea->cantidad - $linea->devuelto, 4));
    }

    private static function devolucionDeClave(object $venta, array $datos): ?int
    {
        $d = DB::table('devoluciones')->where('ruc', $venta->RUCEMPRESA)->where('clave', $datos['clave'])->first();
        if (! $d) {
            return null;
        }
        $normal = fn ($items) => collect($items)->map(fn ($i) => ((int) data_get($i, 'item')).'x'.number_format((float) data_get($i, 'cantidad'), 4, '.', ''))->sort()->values()->all();
        $misma = $d->cod_documento === $venta->COD_DOCUMENTO && $d->serie === $venta->SERI_VENTA && $d->numero_venta === $venta->NUME_VENTA
            && $normal($datos['items']) === $normal(DB::table('devolucion_detalle')->where('devolucion_id', $d->id)->get(['item', 'cantidad']));
        if (! $misma) {
            throw ValidationException::withMessages(['clave' => "La devolución {$d->numero} por ".self::soles($d->total).' ya quedó registrada. Vuelve a abrir la venta para devolver algo más.']);
        }

        return (int) $d->id;
    }

    /** Correlativo por empresa; la fila bloqueada impide que dos cajas tomen el mismo. */
    private static function siguienteNumero(string $ruc): int
    {
        DB::table('correlativos')->insertOrIgnore(['ruc' => $ruc, 'entidad' => 'devolucion', 'ultimo' => 0, 'created_at' => now(), 'updated_at' => now()]);
        $fila = DB::table('correlativos')->where('ruc', $ruc)->where('entidad', 'devolucion')->lockForUpdate()->first();
        DB::table('correlativos')->where('id', $fila->id)->update(['ultimo' => $fila->ultimo + 1, 'updated_at' => now()]);

        return (int) $fila->ultimo + 1;
    }

    // ------------------------------------------------------------------ Caja y almacén

    /**
     * Bloquea, siempre en orden de id, el turno de la venta y el turno abierto de quien opera:
     * ninguno puede cerrarse a la mitad.
     *
     * @return array{0:?CajaTurno, 1:?CajaTurno} turno de la venta, turno abierto del usuario
     */
    private static function bloquearTurnos(User $user, object $venta): array
    {
        $propio = self::turnoDe($venta)?->id;
        $actual = CajaTurno::abiertoDe($user->id, $user->ruc)?->id;
        $turnos = CajaTurno::whereIn('id', array_filter([$propio, $actual]))->orderBy('id')->lockForUpdate()->get()->keyBy('id');
        $abierto = $turnos->get($actual);

        return [$turnos->get($propio), $abierto?->estado === CajaTurno::ABIERTO ? $abierto : null];
    }

    /** A ciegas no se compara: el rechazo le diría a la cajera cuánto debe haber. */
    private static function exigirEfectivo(CajaTurno $turno, User $user, float $monto): void
    {
        $ve = ! $turno->cierre_ciego || $user->administraEmpresaActiva();
        if ($ve && $monto > ArqueoCaja::resumen($turno)['efectivo_esperado']) {
            throw ValidationException::withMessages(['caja' => 'En la caja no hay '.self::soles($monto).' en efectivo. Registra un ingreso de efectivo y vuelve a intentarlo.']);
        }
    }

    private static function retirar(CajaTurno $turno, User $user, float $monto, string $motivo, string $origen, string $referencia): void
    {
        $movimiento = new CajaMovimiento(['ruc' => $turno->ruc, 'caja_turno_id' => $turno->id, 'user_id' => $user->id,
            'tipo' => CajaMovimiento::RETIRO, 'monto' => $monto, 'motivo' => $motivo]);
        $movimiento->forceFill(['origen' => $origen, 'referencia' => $referencia])->save();
    }

    /**
     * Devuelve la mercadería al almacén del que salió, con su documento de ingreso.
     *
     * @param  Collection<int, array{0:object, 1:float}>  $salidas  [línea, cantidad]
     * @return string[]  avisos de lo que no se pudo reponer
     */
    private static function reponerStock(User $user, object $venta, Collection $salidas): array
    {
        $ruc = $venta->RUCEMPRESA;
        $almacen = self::almacenDe($venta);
        if (! $almacen) {
            return ['El stock no cambió: esta venta no descontó de ningún almacén de la empresa.'];
        }

        [$validas, $perdidas] = $salidas->filter(fn ($s) => $s[1] > 0)->partition(fn ($s) => $s[0]->cod_articulo !== null);
        if ($validas->isNotEmpty()) {
            $ahora = now();
            $doc = WarehouseDocument::create([
                'ruc' => $ruc, 'almacen_id' => $almacen, 'user_id' => $user->id, 'operacion_id' => self::operacion(),
                'tipo_movimiento' => 'INGRESO', 'referencia' => TipoComprobante::nombre(trim($venta->COD_DOCUMENTO)).' '.self::referencia($venta), 'fecha' => $ahora, 'estado' => 1, 'created_at' => $ahora, 'updated_at' => $ahora,
            ]);
            foreach ($validas as [$linea, $cantidad]) {
                WarehouseDocumentDetail::create([
                    'warehouse_document_id' => $doc->id, 'cod_articulo' => $linea->cod_articulo, 'cantidad' => $cantidad,
                    'precio_unitario' => $linea->precio, 'costo' => 0, 'estado' => 1, 'created_at' => $ahora, 'updated_at' => $ahora,
                ]);
            }
            // Mismo orden que la venta, para que no se bloqueen entre sí.
            foreach ($validas->groupBy(fn ($s) => $s[0]->cod_articulo)->map(fn ($g) => $g->sum(fn ($s) => $s[1]))->sortKeys() as $codigo => $cantidad) {
                DB::statement(
                    'INSERT INTO inventario (ruc, almacen_id, cod_articulo, stock, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)
                     ON CONFLICT (ruc, almacen_id, cod_articulo) DO UPDATE SET stock = inventario.stock + excluded.stock, updated_at = excluded.updated_at',
                    [$ruc, $almacen, $codigo, $cantidad, $ahora, $ahora]
                );
            }
        }

        return $perdidas->isEmpty() ? [] : ['No volvió al stock porque ya no está en el catálogo: '.$perdidas->map(fn ($s) => $s[0]->nombre)->implode(', ').'.'];
    }

    /** Almacén que descontó la venta. Null: ventas del sistema anterior, que no descontaron este inventario. */
    public static function almacenDe(object $venta): ?int
    {
        $almacen = trim((string) $venta->CODALMACEN);

        return ctype_digit($almacen) && strlen($almacen) <= 9 && DB::table('sucursal_almacen as sa')->join('sucursal as s', 's.id', '=', 'sa.sucursal_id')
            ->where('sa.almacen_id', (int) $almacen)->where('s.user_ruc', $venta->RUCEMPRESA)->exists() ? (int) $almacen : null;
    }

    private static function operacion(): int
    {
        return (int) (DB::table('operacion')->where('descripcion', self::OPERACION)->value('id') ?? DB::table('operacion')->insertGetId([
            'descripcion' => self::OPERACION, 'tipo_movimiento' => 'ENTRADA', 'cod_sunat' => '05', 'estado' => 1, 'created_at' => now(), 'updated_at' => now(),
        ]));
    }

    // ------------------------------------------------------------------ Utilidades

    /** Filas del comprobante, solo de esta empresa (NULL: antiguas sin atribuir). */
    private static function delComprobante(string $tabla, string $numero, object $venta)
    {
        return DB::table($tabla)->where('COD_DOCUMENTO', $venta->COD_DOCUMENTO)->where('SERI_VENTA', $venta->SERI_VENTA)->where($numero, $venta->NUME_VENTA)
            ->where(fn ($q) => $q->where('RUCEMPRESA', $venta->RUCEMPRESA)
                ->when($tabla !== 'ventas', fn ($q) => $q->orWhereNull('RUCEMPRESA')));
    }

    private static function rechazarSi(?string $motivo): void
    {
        if ($motivo) {
            throw ValidationException::withMessages(['venta' => $motivo]);
        }
    }

    private static function esEfectivo(string $descripcion): bool
    {
        return mb_strtoupper(trim($descripcion)) === 'EFECTIVO';
    }

    private static function titulo(string $texto): string
    {
        return mb_convert_case(mb_strtolower(trim($texto)), MB_CASE_TITLE);
    }

    public static function soles(float|int|string|null $n): string
    {
        return 'S/ '.number_format((float) $n, 2);
    }

    public static function cantidad(float $n): string
    {
        return rtrim(rtrim(number_format($n, 4, '.', ''), '0'), '.');
    }
}
