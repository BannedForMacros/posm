<?php

namespace App\Services;

use Carbon\CarbonImmutable;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Cifras de venta de una empresa en un periodo. La usan los reportes y el panel, para que nunca
 * digan cosas distintas.
 *
 * Reglas (todas las secciones suman lo mismo, `neto`):
 *  - Vendido = TOTAL_VENTA de las ventas vigentes, el día en que se emitieron. Una venta anulada
 *    (ESTA_VENTA = 0) no cuenta en ninguna parte.
 *  - Las devoluciones restan el día en que se hicieron, a quien las hizo y en la caja donde se
 *    hicieron (sin turno: la caja de la venta). Neto = vendido − devoluciones.
 *  - Forma de pago = monto aplicado (TMONT_FORMAP). Lo vendido sin pago registrado va aparte.
 *  - Caja y cajero salen del turno (`cierre_caja`); sin turno, el cajero es el nombre en CREA_USUARIO.
 *  - Detalle y pagos se unen también por RUCEMPRESA; NULL son filas antiguas sin atribuir.
 */
final class ReporteVentas
{
    private const VIGENTE = 'COALESCE(v."ESTA_VENTA", 1) <> 0';
    private const SIN_REGISTRO_DE_ANULACION = 'NOT EXISTS (SELECT 1 FROM ventas_anuladas x WHERE x.ruc = v."RUCEMPRESA"
        AND x.cod_documento = v."COD_DOCUMENTO" AND x.serie = v."SERI_VENTA" AND x.numero = v."NUME_VENTA")';

    private ?array $cubo = null;
    private ?array $devoluciones = null;
    private ?array $formas = null;
    private ?array $personas = null;

    /** Fechas 'Y-m-d' ya validadas; null = sin límite. $mes (1-12) filtra ese mes en cualquier año. */
    public function __construct(
        private readonly string $ruc,
        private readonly ?string $desde,
        private readonly ?string $hasta,
        private readonly ?int $cajaId = null,
        private readonly ?int $userId = null,
        private readonly ?int $mes = null,
    ) {
    }

    // --------------------------------------------------------------- secciones

    public function resumen(): array
    {
        $ventas = array_sum(array_column($this->cubo(), 'ventas'));
        $vendido = $this->suma($this->cubo(), 'vendido');
        $devuelto = $this->suma($this->devoluciones(), 'total');
        $anuladas = $this->anuladas();
        $cobranzas = $this->cobranzas();

        return [
            'neto' => round($vendido - $devuelto, 2),
            'vendido' => $vendido,
            'ventas' => $ventas,
            'ticket' => $ventas ? round($vendido / $ventas, 2) : 0.0,
            'devoluciones' => ['cantidad' => array_sum(array_column($this->devoluciones(), 'cantidad')), 'monto' => $devuelto],
            'descuentos' => ['cantidad' => array_sum(array_column($this->cubo(), 'con_descuento')), 'monto' => $this->suma($this->cubo(), 'descuento')],
            'anuladas' => ['cantidad' => count($anuladas), 'monto' => $this->suma($anuladas, 'monto')],
            'credito' => ['cantidad' => array_sum(array_column($this->creditos(), 'operaciones')), 'monto' => $this->suma($this->creditos(), 'cobrado')],
            'cobranzas' => ['cantidad' => (int) $cobranzas->cantidad, 'monto' => round((float) $cobranzas->monto, 2)],
        ];
    }

    /** Una fila por día; con rango definido incluye los días sin ventas (hasta hoy). */
    public function porDia(): array
    {
        $filas = $this->agrupar(fn ($f) => $f->dia);
        if ($this->desde && $this->hasta) {
            $fin = min($this->hasta, now()->format('Y-m-d'));
            for ($d = CarbonImmutable::parse($this->desde); ($dia = $d->format('Y-m-d')) <= $fin; $d = $d->addDay()) {
                $filas[$dia] ??= $this->filaVacia();
            }
        }
        ksort($filas);

        return $this->lista($filas, 'dia');
    }

    /** 1 = lunes … 7 = domingo, con el promedio por cada vez que ese día cayó en el periodo. */
    public function porDiaSemana(): array
    {
        $filas = array_fill_keys(range(1, 7), $this->filaVacia() + ['dias' => 0]);
        foreach ($this->porDia() as $f) {
            $n = CarbonImmutable::parse($f['dia'])->dayOfWeekIso;
            $filas[$n]['dias']++;
            $this->acumular($filas[$n], $f);
        }

        return array_map(fn ($f) => $f + ['promedio' => $f['dias'] ? round($f['neto'] / $f['dias'], 2) : 0.0], $this->lista($filas, 'dia_semana'));
    }

    /** Horas de la primera a la última con movimiento; `hora` null = ventas antiguas sin hora. */
    public function porHora(): array
    {
        $filas = $this->agrupar(function ($f) {
            $h = rtrim((string) $f->hora, ':');

            return ctype_digit($h) && (int) $h < 24 ? (int) $h : '';
        });
        $sinHora = $filas[''] ?? null;
        unset($filas['']);
        foreach ($filas ? range(min(array_keys($filas)), max(array_keys($filas))) : [] as $h) {
            $filas[$h] ??= $this->filaVacia();
        }
        ksort($filas);
        $lista = $this->lista($filas, 'hora');
        if ($sinHora) {
            $lista[] = ['hora' => null] + $sinHora;
        }

        return $lista;
    }

    /** Ventas y todo lo que conviene vigilar de cada cajero. */
    public function porCajero(): array
    {
        $filas = [];
        $extra = ['descuentos' => 0.0, 'ventas_con_descuento' => 0, 'promociones' => 0.0, 'precios_cambiados' => 0, 'rebaja_precios' => 0.0,
            'anuladas' => 0, 'monto_anulado' => 0.0, 'devoluciones' => 0, 'autorizaciones' => 0];
        $fila = function (int|string $clave) use (&$filas, $extra): array {
            return $filas[$clave] ?? $this->filaVacia() + $extra;
        };

        foreach ($this->cubo() as $c) {
            $k = $this->persona($c->user_id, $c->usuario);
            $f = $fila($k);
            $this->acumular($f, ['ventas' => $c->ventas, 'vendido' => $c->vendido]);
            $f['descuentos'] += $c->descuento;
            $f['ventas_con_descuento'] += $c->con_descuento;
            $filas[$k] = $f;
        }
        foreach ($this->devoluciones() as $d) {
            $k = $this->persona($d->user_id, null);
            $f = $fila($k);
            $this->acumular($f, ['devuelto' => $d->total]);
            $f['devoluciones'] += $d->cantidad;
            $filas[$k] = $f;
        }
        foreach ($this->lineasConRebaja() as $l) {
            $k = $this->persona($l->user_id, $l->usuario);
            $f = $fila($k);
            $f['promociones'] += (float) $l->promociones;
            $f['precios_cambiados'] += (int) $l->precios_cambiados;
            $f['rebaja_precios'] += (float) $l->rebaja;
            $filas[$k] = $f;
        }
        foreach ($this->anuladas() as $a) {
            $k = $this->persona($a->user_id, $a->usuario);
            $f = $fila($k);
            $f['anuladas']++;
            $f['monto_anulado'] += $a->monto;
            $filas[$k] = $f;
        }
        foreach ($this->autorizaciones()->selectRaw('a.solicitado_por AS user_id, COUNT(*) AS n')->groupBy('a.solicitado_por')->get() as $a) {
            $k = $this->persona($a->user_id, null);
            $f = $fila($k);
            $f['autorizaciones'] = (int) $a->n;
            $filas[$k] = $f;
        }

        return collect($filas)->map(function ($f, $k) {
            $f = array_map(fn ($n) => is_float($n) ? round($n, 2) : $n, $f);

            return ['cajero' => $this->nombre($k), 'user_id' => is_int($k) ? $k : null] + $f + [
                'ticket' => $f['ventas'] ? round($f['vendido'] / $f['ventas'], 2) : 0.0,
                // El descuento de una promoción lo decide la empresa, no quien cobra.
                'descuentos_manuales' => max(0.0, round($f['descuentos'] - $f['promociones'], 2)),
            ];
        })->sortByDesc('neto')->values()->all();
    }

    /** `id` null = lo vendido que no tiene (o no cuadra con) una forma de pago registrada. */
    public function porFormaPago(): array
    {
        if ($this->formas !== null) {
            return $this->formas;
        }
        $maestro = DB::table('maestroformapago')->orderBy('codformapago')->get(['codformapago', 'descripcion', 'tipocredito'])->keyBy(fn ($f) => (int) $f->codformapago);
        $filas = [];
        $nueva = fn ($id, string $nombre) => ['id' => $id, 'forma' => $nombre, 'credito' => (bool) ($maestro[$id]->tipocredito ?? false),
            'operaciones' => 0, 'cobrado' => 0.0, 'devuelto' => 0.0, 'neto' => 0.0];
        $nombre = fn ($id) => isset($maestro[$id]) ? mb_convert_case(mb_strtolower(trim($maestro[$id]->descripcion)), MB_CASE_TITLE) : 'Otra forma de pago';

        $pagos = $this->unirPagos($this->vigentes())->groupBy('p.ID_FPAGO')
            ->selectRaw('p."ID_FPAGO" AS id, COUNT(*) AS n, COALESCE(SUM(p."TMONT_FORMAP"), 0) AS monto')->get();
        foreach ($pagos as $p) {
            $id = isset($maestro[(int) $p->id]) ? (int) $p->id : 0;
            $filas[$id] ??= $nueva($id, $nombre($id));
            $filas[$id]['operaciones'] += (int) $p->n;
            $filas[$id]['cobrado'] += (float) $p->monto;
        }

        $sinPago = round($this->suma($this->cubo(), 'vendido') - array_sum(array_column($filas, 'cobrado')), 2);
        if (abs($sinPago) >= 0.01) {
            $filas['sin'] = $nueva(null, $sinPago > 0 ? 'Sin forma de pago registrada' : 'Pagos antiguos registrados de más');
            $filas['sin']['cobrado'] = $sinPago;
            $filas['sin']['operaciones'] = $this->sinPago($this->vigentes()->where('v.TOTAL_VENTA', '<>', 0))->count();
        }

        // Una devolución puede bajar la deuda del cliente en vez de entregar dinero.
        $credito = (int) ($maestro->first(fn ($f) => (bool) $f->tipocredito)->codformapago ?? 0);
        foreach ($this->devoluciones() as $d) {
            foreach ([[$credito, $d->aplicado_credito], [(int) $d->forma_pago_id, round($d->total - $d->aplicado_credito, 2)]] as [$id, $monto]) {
                if ($monto != 0) {
                    $clave = isset($maestro[$id]) ? $id : 'sin';
                    $filas[$clave] ??= $clave === 'sin' ? $nueva(null, 'Sin forma de pago registrada') : $nueva($id, $nombre($id));
                    $filas[$clave]['devuelto'] += $monto;
                }
            }
        }

        return $this->formas = collect($filas)->map(fn ($f) => array_merge($f, [
            'cobrado' => round($f['cobrado'], 2), 'devuelto' => round($f['devuelto'], 2), 'neto' => round($f['cobrado'] - $f['devuelto'], 2),
        ]))->sort(fn ($a, $b) => ($a['id'] === null) <=> ($b['id'] === null) ?: $b['neto'] <=> $a['neto'])->values()->all();
    }

    /** @return array{productos: array, familias: array, sin_detalle: float}  Σ neto + sin_detalle = neto del resumen */
    public function porProducto(): array
    {
        $vendidos = $this->unirDetalle($this->vigentes())->groupBy('d.COD_ARTICULO')
            ->selectRaw('d."COD_ARTICULO" AS cod, MAX(d."CODIGOARTINTERNO") AS interno, COALESCE(SUM(d."CANT_VENTASD"), 0) AS cantidad,
                COALESCE(SUM(COALESCE(d."TIMP_VENTASD", d."CANT_VENTASD" * d."PUNI_VENTASD")), 0) AS vendido')->get()->keyBy(fn ($f) => (string) $f->cod);
        $devueltos = $this->devolucionesBase()->join('devolucion_detalle as dd', 'dd.devolucion_id', '=', 'd.id')->groupBy('dd.cod_articulo')
            ->selectRaw('dd.cod_articulo AS cod, SUM(dd.cantidad) AS cantidad, SUM(dd.monto) AS monto')->get()->keyBy(fn ($f) => (string) $f->cod);

        $familias = DB::table('familia')->where('ruc', $this->ruc)->pluck('familia', 'codfamilia');
        $articulos = DB::table('articulos')->where('ruc', $this->ruc)->get(['codarticulo', 'codigo', 'nombrearticulo', 'codfamilia'])->keyBy('codarticulo');

        $productos = [];
        foreach ($vendidos->keys()->concat($devueltos->keys())->unique() as $cod) {
            $a = $articulos[$cod] ?? null;
            $v = $vendidos[$cod] ?? null;
            $d = $devueltos[$cod] ?? null;
            $vendido = round((float) ($v->vendido ?? 0), 2);
            $devuelto = round((float) ($d->monto ?? 0), 2);
            $productos[] = [
                'cod' => (string) $cod,
                'codigo' => $a?->codigo ?? $v?->interno ?? (string) $cod,
                'producto' => $a?->nombrearticulo,
                'familia' => $a ? ($familias[$a->codfamilia] ?? null) : null,
                'cantidad' => round((float) ($v->cantidad ?? 0) - (float) ($d->cantidad ?? 0), 4),
                'vendido' => $vendido,
                'devuelto' => $devuelto,
                'neto' => round($vendido - $devuelto, 2),
            ];
        }
        usort($productos, fn ($a, $b) => $b['neto'] <=> $a['neto'] ?: strcmp($a['cod'], $b['cod']));

        $porFamilia = collect($productos)->groupBy(fn ($p) => $p['familia'] ?? '')->map(fn ($g, $nombre) => [
            'familia' => $nombre === '' ? 'Sin familia' : $nombre,
            'productos' => $g->count(),
            'cantidad' => round($g->sum('cantidad'), 4),
            'vendido' => round($g->sum('vendido'), 2),
            'devuelto' => round($g->sum('devuelto'), 2),
            'neto' => round($g->sum('neto'), 2),
        ])->sortByDesc('neto')->values()->all();

        $neto = $this->suma($this->cubo(), 'vendido') - $this->suma($this->devoluciones(), 'total');

        return ['productos' => $productos, 'familias' => $porFamilia, 'sin_detalle' => round($neto - array_sum(array_column($productos, 'neto')), 2)];
    }

    /** Permisos usados, anulaciones y devoluciones, de lo más reciente a lo más antiguo. */
    public function operaciones(?int $limite = null): array
    {
        $filas = [];
        $q = $this->autorizaciones()->orderByDesc('a.created_at')->orderByDesc('a.id');
        foreach ($q->when($limite, fn ($q) => $q->limit($limite))->get(['a.*']) as $a) {
            $filas[] = ['fecha' => (string) $a->created_at, 'tipo' => $a->tipo, 'cajero' => $this->nombre((int) $a->solicitado_por),
                'autorizo' => $this->nombre((int) $a->autorizado_por), 'referencia' => $a->referencia, 'detalle' => $a->detalle, 'monto' => null];
        }
        foreach ($this->anuladas() as $a) {
            $filas[] = ['fecha' => $a->fecha, 'tipo' => 'anulacion', 'cajero' => $this->nombre($this->persona($a->user_id, $a->usuario)),
                'autorizo' => $a->autorizado_por ? $this->nombre((int) $a->autorizado_por) : null, 'referencia' => $a->referencia,
                'detalle' => $a->motivo ?? 'Sin motivo registrado', 'monto' => $a->monto];
        }
        foreach ($this->devolucionesBase()->get(['d.*']) as $d) {
            $filas[] = ['fecha' => (string) $d->created_at, 'tipo' => 'devolucion', 'cajero' => $this->nombre((int) $d->user_id),
                'autorizo' => $this->nombre((int) $d->autorizado_por), 'referencia' => "{$d->serie}-{$d->numero_venta}", 'detalle' => $d->motivo, 'monto' => round((float) $d->total, 2)];
        }
        usort($filas, fn ($a, $b) => strcmp($b['fecha'], $a['fecha']));

        return $limite ? array_slice($filas, 0, $limite) : $filas;
    }

    /** Para el panel: neto por establecimiento de la venta. */
    public function porSucursal(): array
    {
        $filas = [];
        $campos = 'v."CODIGOSUCURSAL" AS codigo, MAX(v."NOMBRESUCURSAL") AS nombre';
        foreach ($this->vigentes()->groupBy('v.CODIGOSUCURSAL')->selectRaw("{$campos}, SUM(v.\"TOTAL_VENTA\") AS monto")->get() as $f) {
            $filas[(string) $f->codigo] = ['Sucursal' => $f->codigo, 'Nombre' => $f->nombre, 'MontoTotal' => (float) $f->monto];
        }
        foreach ($this->devolucionesBase()->groupBy('v.CODIGOSUCURSAL')->selectRaw("{$campos}, SUM(d.total) AS monto")->get() as $f) {
            $filas[(string) $f->codigo] ??= ['Sucursal' => $f->codigo, 'Nombre' => $f->nombre, 'MontoTotal' => 0.0];
            $filas[(string) $f->codigo]['MontoTotal'] -= (float) $f->monto;
        }

        return collect($filas)->map(fn ($f) => array_merge($f, ['MontoTotal' => round($f['MontoTotal'], 2)]))->sortByDesc('MontoTotal')->values()->all();
    }

    public function clientesUnicos(): int
    {
        return (int) $this->vigentes()->selectRaw("COUNT(DISTINCT CASE WHEN v.\"TIPODOCUMENTOCLI\" IN ('RUC','DNI','CE','PAS')
            THEN v.\"NUMERODOCUMENTOCLI\" ELSE v.\"RAZONSOCIALCLI\" END) AS n")->value('n');
    }

    // ----------------------------------------------------------------- consultas

    /** Ventas vigentes por día, hora, caja y cajero: de aquí salen casi todas las secciones, en una sola lectura. */
    private function cubo(): array
    {
        return $this->cubo ??= $this->vigentes()
            ->selectRaw('substr(v."FEMI_VENTA", 1, 10) AS dia, substr(v."HORAEMISION", 1, 2) AS hora, t.user_id AS user_id,
                CASE WHEN t.user_id IS NULL THEN v."CREA_USUARIO" END AS usuario, COUNT(*) AS ventas,
                COALESCE(SUM(v."TOTAL_VENTA"), 0) AS vendido, COALESCE(SUM(v."TDES_VENTA"), 0) AS descuento,
                SUM(CASE WHEN v."TDES_VENTA" > 0 THEN 1 ELSE 0 END) AS con_descuento')
            ->groupByRaw('1, 2, 3, 4')->get()
            ->each(function ($f) {
                $f->ventas = (int) $f->ventas;
                $f->con_descuento = (int) $f->con_descuento;
                $f->vendido = (float) $f->vendido;
                $f->descuento = (float) $f->descuento;
            })->all();
    }

    private function devoluciones(): array
    {
        return $this->devoluciones ??= $this->devolucionesBase()
            ->selectRaw('substr(CAST(d.created_at AS TEXT), 1, 10) AS dia, substr(CAST(d.created_at AS TEXT), 12, 2) AS hora, d.user_id AS user_id,
                d.forma_pago_id AS forma_pago_id, COUNT(*) AS cantidad, SUM(d.total) AS total, SUM(d.aplicado_credito) AS aplicado_credito')
            ->groupByRaw('1, 2, 3, 4')->get()
            ->each(function ($f) {
                $f->cantidad = (int) $f->cantidad;
                $f->total = (float) $f->total;
                $f->aplicado_credito = (float) $f->aplicado_credito;
            })->all();
    }

    private function ventas(): Builder
    {
        $q = $this->unirTurno(DB::table('ventas as v'))->where('v.RUCEMPRESA', $this->ruc);
        $this->enPeriodo($q, 'v."FEMI_VENTA"');
        if ($this->cajaId) {
            $q->where('t.caja_id', $this->cajaId);
        }
        if ($this->userId) {
            $nombre = array_search($this->userId, $this->personas()['por_nombre'], true);
            $q->where(fn ($q) => $q->where('t.user_id', $this->userId)
                ->when($nombre !== false, fn ($q) => $q->orWhere(fn ($q) => $q->whereNull('t.user_id')->where('v.CREA_USUARIO', $nombre))));
        }

        return $q;
    }

    private function vigentes(): Builder
    {
        return $this->ventas()->whereRaw(self::VIGENTE);
    }

    /** `cierre_caja` es texto y en ventas antiguas puede traer cualquier cosa: se compara como texto. */
    private function unirTurno(Builder $q): Builder
    {
        return $q->leftJoin('caja_turnos as t', fn ($j) => $j->on('t.ruc', '=', 'v.RUCEMPRESA')->on(DB::raw('CAST(t.id AS TEXT)'), '=', 'v.cierre_caja'));
    }

    /** Devoluciones del periodo cuya venta sigue vigente: si se anuló después, ya no hay nada que restar. */
    private function devolucionesBase(): Builder
    {
        $q = DB::table('devoluciones as d')
            ->leftJoin('ventas as v', fn ($j) => $j->on('v.RUCEMPRESA', '=', 'd.ruc')->on('v.COD_DOCUMENTO', '=', 'd.cod_documento')
                ->on('v.SERI_VENTA', '=', 'd.serie')->on('v.NUME_VENTA', '=', 'd.numero_venta'));

        return $this->deTurno($q, 'd')->whereRaw(self::VIGENTE);
    }

    /** Anulaciones por el día en que se anuló. Las antiguas sin registro, por el día de la venta. */
    private function anuladas(): array
    {
        $q = DB::table('ventas_anuladas as d')
            ->leftJoin('ventas as v', fn ($j) => $j->on('v.RUCEMPRESA', '=', 'd.ruc')->on('v.COD_DOCUMENTO', '=', 'd.cod_documento')
                ->on('v.SERI_VENTA', '=', 'd.serie')->on('v.NUME_VENTA', '=', 'd.numero'));

        $filas = $this->deTurno($q, 'd')->get(['d.*'])->map(fn ($a) => (object) [
            'fecha' => (string) $a->created_at, 'user_id' => (int) $a->user_id, 'usuario' => null, 'autorizado_por' => $a->autorizado_por,
            'referencia' => "{$a->serie}-{$a->numero}", 'motivo' => $a->motivo, 'monto' => round((float) $a->total, 2),
        ]);
        $antiguas = $this->ventas()->where('v.ESTA_VENTA', 0)->whereRaw(self::SIN_REGISTRO_DE_ANULACION)
            ->get(['v.FEMI_VENTA', 'v.HORAEMISION', 'v.SERI_VENTA', 'v.NUME_VENTA', 'v.TOTAL_VENTA', 'v.CREA_USUARIO', 't.user_id'])
            ->map(fn ($v) => (object) [
                'fecha' => trim(substr((string) $v->FEMI_VENTA, 0, 10).' '.$v->HORAEMISION), 'user_id' => $v->user_id, 'usuario' => $v->CREA_USUARIO, 'autorizado_por' => null,
                'referencia' => "{$v->SERI_VENTA}-{$v->NUME_VENTA}", 'motivo' => null, 'monto' => round((float) $v->TOTAL_VENTA, 2),
            ]);

        return $filas->concat($antiguas)->all();
    }

    /** Cobros de ventas al crédito anteriores: entran a caja, no son ventas del periodo. */
    private function cobranzas(): object
    {
        $q = DB::table('cobranzas as d')->leftJoin('caja_turnos as td', 'td.id', '=', 'd.caja_turno_id')->where('d.ruc', $this->ruc)
            ->when($this->cajaId, fn ($q) => $q->where('td.caja_id', $this->cajaId))
            ->when($this->userId, fn ($q) => $q->where('d.user_id', $this->userId));

        return $this->enPeriodo($q, 'd.created_at')->selectRaw('COUNT(*) AS cantidad, COALESCE(SUM(d.monto), 0) AS monto')->first();
    }

    /** Permisos de descuento, precio y crédito; anular y devolver ya salen de sus propias tablas. */
    private function autorizaciones(): Builder
    {
        $q = DB::table('autorizaciones as a')->where('a.ruc', $this->ruc)->whereNotIn('a.tipo', ['anulacion', 'devolucion', 'pin_fallido'])
            ->when($this->userId, fn ($q) => $q->where('a.solicitado_por', $this->userId))
            ->when($this->cajaId, fn ($q) => $q->whereExists(fn ($s) => $this->unirTurno($s->from('ventas as v')->selectRaw('1'))
                ->where('v.RUCEMPRESA', $this->ruc)->where('t.caja_id', $this->cajaId)
                ->whereRaw('v."SERI_VENTA" || \'-\' || v."NUME_VENTA" = a.referencia')));

        return $this->enPeriodo($q, 'a.created_at');
    }

    private function lineasConRebaja(): Collection
    {
        return $this->unirDetalle($this->vigentes())
            ->where(fn ($q) => $q->whereNotNull('d.PRECIO_LISTA')->orWhereNotNull('d.PROMOCION'))
            ->selectRaw('t.user_id AS user_id, CASE WHEN t.user_id IS NULL THEN v."CREA_USUARIO" END AS usuario,
                SUM(CASE WHEN d."PROMOCION" IS NOT NULL THEN COALESCE(d."TDESC_VENTASD", 0) ELSE 0 END) AS promociones,
                SUM(CASE WHEN d."PRECIO_LISTA" IS NOT NULL THEN 1 ELSE 0 END) AS precios_cambiados,
                SUM(CASE WHEN d."PRECIO_LISTA" > d."PUNI_VENTASD" THEN (d."PRECIO_LISTA" - d."PUNI_VENTASD") * d."CANT_VENTASD" ELSE 0 END) AS rebaja')
            ->groupByRaw('1, 2')->get();
    }

    private function creditos(): array
    {
        return array_filter($this->porFormaPago(), fn ($f) => $f['credito']);
    }

    /** Filtros de las tablas con turno propio (devoluciones, anulaciones): cuenta quién y dónde se hizo. */
    private function deTurno(Builder $q, string $alias): Builder
    {
        $this->unirTurno($q)->leftJoin('caja_turnos as td', 'td.id', '=', "{$alias}.caja_turno_id")
            ->where("{$alias}.ruc", $this->ruc)
            ->when($this->cajaId, fn ($q) => $q->whereRaw('COALESCE(td.caja_id, t.caja_id) = ?', [$this->cajaId]))
            ->when($this->userId, fn ($q) => $q->where("{$alias}.user_id", $this->userId));

        return $this->enPeriodo($q, "{$alias}.created_at");
    }

    private function enPeriodo(Builder $q, string $columna): Builder
    {
        if ($this->desde) {
            $q->whereRaw("{$columna} >= ?", [$this->desde]);
        }
        if ($this->hasta) { // el día completo, aunque el valor traiga hora
            $q->whereRaw("{$columna} < ?", [CarbonImmutable::parse($this->hasta)->addDay()->format('Y-m-d')]);
        }
        if ($this->mes) {
            $q->whereRaw("substr(CAST({$columna} AS TEXT), 6, 2) = ?", [sprintf('%02d', $this->mes)]);
        }

        return $q;
    }

    private function unirDetalle(Builder $q): Builder
    {
        return $q->joinSub($this->deEmpresa('ventasdetalle'), 'd', fn ($j) => $j->on('d.COD_DOCUMENTO', '=', 'v.COD_DOCUMENTO')
            ->on('d.SERI_VENTA', '=', 'v.SERI_VENTA')->on('d.NUME_VENTA', '=', 'v.NUME_VENTA'));
    }

    private function unirPagos(Builder $q): Builder
    {
        return $q->joinSub($this->deEmpresa('ventaformapago'), 'p', fn ($j) => $j->on('p.COD_DOCUMENTO', '=', 'v.COD_DOCUMENTO')
            ->on('p.SERI_VENTA', '=', 'v.SERI_VENTA')->on('p.NUME_VENTAS', '=', 'v.NUME_VENTA'));
    }

    private function sinPago(Builder $q): Builder
    {
        return $q->whereNotExists(fn ($s) => $s->fromSub($this->deEmpresa('ventaformapago'), 'p')->selectRaw('1')
            ->whereColumn('p.COD_DOCUMENTO', 'v.COD_DOCUMENTO')->whereColumn('p.SERI_VENTA', 'v.SERI_VENTA')->whereColumn('p.NUME_VENTAS', 'v.NUME_VENTA'));
    }

    /** Filas de la empresa y las antiguas sin atribuir. Con UNION ALL usa el índice; con OR, Postgres leía todo por cada venta. */
    private function deEmpresa(string $tabla): Builder
    {
        return DB::table($tabla)->where('RUCEMPRESA', $this->ruc)->unionAll(DB::table($tabla)->whereNull('RUCEMPRESA'));
    }

    // ----------------------------------------------------------------- utilidades

    private function agrupar(callable $clave): array
    {
        $filas = [];
        foreach ($this->cubo() as $c) {
            $k = $clave($c) ?? '';
            $filas[$k] ??= $this->filaVacia();
            $this->acumular($filas[$k], ['ventas' => $c->ventas, 'vendido' => $c->vendido]);
        }
        foreach ($this->devoluciones() as $d) {
            $k = $clave($d) ?? '';
            $filas[$k] ??= $this->filaVacia();
            $this->acumular($filas[$k], ['devuelto' => $d->total]);
        }

        return $filas;
    }

    private function filaVacia(): array
    {
        return ['ventas' => 0, 'vendido' => 0.0, 'devuelto' => 0.0, 'neto' => 0.0];
    }

    private function acumular(array &$fila, array $suma): void
    {
        $fila['ventas'] += $suma['ventas'] ?? 0;
        $fila['vendido'] = round($fila['vendido'] + ($suma['vendido'] ?? 0), 2);
        $fila['devuelto'] = round($fila['devuelto'] + ($suma['devuelto'] ?? 0), 2);
        $fila['neto'] = round($fila['vendido'] - $fila['devuelto'], 2);
    }

    private function lista(array $filas, string $clave): array
    {
        return array_map(fn ($k, $f) => [$clave => $k] + $f, array_keys($filas), array_values($filas));
    }

    private function suma(array $filas, string $campo): float
    {
        return round(array_sum(array_column($filas, $campo)), 2);
    }

    /** Clave de un cajero: su id, o su nombre si la venta es anterior a los turnos y no se reconoce. */
    private function persona(int|string|null $id, ?string $nombre): int|string
    {
        return $id ? (int) $id : ($this->personas()['por_nombre'][$nombre ?? ''] ?? 'n:'.$nombre);
    }

    private function nombre(int|string $clave): string
    {
        if (is_int($clave)) {
            $this->personas(); // quien ya no está en la empresa se busca aparte
            return $this->personas['por_id'][$clave] ??= (DB::table('users')->where('id', $clave)->value('name') ?? "Usuario {$clave}");
        }

        return $clave === 'n:' ? 'Sin cajero registrado' : substr($clave, 2);
    }

    /** @return array{por_id: array<int,string>, por_nombre: array<string,int>} el nombre solo identifica si nadie más lo lleva */
    private function personas(): array
    {
        if ($this->personas === null) {
            $gente = DB::table('users as u')->join('empresa_user as eu', 'eu.user_id', '=', 'u.id')->join('empresas as e', 'e.id', '=', 'eu.empresa_id')
                ->where('e.ruc', $this->ruc)->pluck('u.name', 'u.id');
            $unicos = $gente->countBy()->filter(fn ($n) => $n === 1);
            $this->personas = [
                'por_id' => $gente->all(),
                'por_nombre' => $gente->filter(fn ($n) => isset($unicos[$n]))->mapWithKeys(fn ($n, $id) => [$n => (int) $id])->all(),
            ];
        }

        return $this->personas;
    }
}
