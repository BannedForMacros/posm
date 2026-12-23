<?php

namespace Tests\Feature\Reportes;

use App\Http\Controllers\Api\ReporteVentasController;
use App\Models\Caja;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Concerns\CreaEsquemaNegocio;
use Tests\TestCase;

class ReporteVentasTest extends TestCase
{
    use CreaEsquemaNegocio;
    use RefreshDatabase;

    private const RUC = '20100070970';
    private const OTRO_RUC = '20117332714';
    private const RANGO = 'desde=2026-12-01&hasta=2026-12-07';

    private $empresa;
    private User $admin;
    private User $ana;
    private User $luis;
    private int $arroz;
    private int $taza;
    private int $caja1;
    private int $caja2;
    private int $turnoAna;
    private int $turnoLuis;
    private int $numero = 0;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo('2026-12-23 12:00:00');
        $this->crearEsquemaNegocio();
        [$this->empresa, $this->admin] = $this->empresaConUsuario(self::RUC);
        $this->ana = $this->operador('Ana');
        $this->luis = $this->operador('Luis');
        DB::table('familia')->insert(['codfamilia' => '001', 'ruc' => self::RUC, 'familia' => 'Abarrotes', 'estado' => 1]);
        $this->arroz = $this->crearArticulo(self::RUC, ['nombrearticulo' => 'Arroz', 'codigo' => 'ARR', 'codfamilia' => '001']);
        $this->taza = $this->crearArticulo(self::RUC, ['nombrearticulo' => 'Taza', 'codigo' => 'TAZ']);
        $this->caja1 = Caja::create(['ruc' => self::RUC, 'nombre' => 'Mostrador'])->id;
        $this->caja2 = Caja::create(['ruc' => self::RUC, 'nombre' => 'Patio'])->id;
        $this->turnoAna = $this->turno($this->ana, $this->caja1);
        $this->turnoLuis = $this->turno($this->luis, $this->caja2);
    }

    private function operador(string $nombre): User
    {
        $u = User::factory()->create(['ruc' => null, 'name' => $nombre]);
        $this->empresa->users()->attach($u->id, ['rol' => 'operador', 'activo' => true]);

        return $u;
    }

    private function turno(User $u, int $caja): int
    {
        $id = $this->abrirTurno($u, self::RUC);
        DB::table('caja_turnos')->where('id', $id)->update(['caja_id' => $caja]);

        return $id;
    }

    /** @param array<int, float> $pagos forma => monto · @param array $lineas [articulo, cantidad, precio, extra] */
    private function venta(string $fecha, ?string $hora, ?int $turno, array $lineas, array $pagos, array $cabecera = []): string
    {
        $numero = (string) ($cabecera['NUME_VENTA'] ?? ++$this->numero);
        $ruc = $cabecera['RUCEMPRESA'] ?? self::RUC;
        $clave = ['COD_DOCUMENTO' => '03', 'SERI_VENTA' => 'B001'];
        $total = 0;
        foreach ($lineas as $i => [$art, $cant, $precio]) {
            $extra = $lineas[$i][3] ?? [];
            $importe = round($cant * $precio - ($extra['TDESC_VENTASD'] ?? 0), 2);
            $total += $importe;
            DB::table('ventasdetalle')->insert($clave + $extra + ['RUCEMPRESA' => $ruc, 'NUME_VENTA' => $numero, 'ID_VENTASD' => $i + 1, 'COD_ARTICULO' => (string) $art,
                'CANT_VENTASD' => $cant, 'PUNI_VENTASD' => $precio, 'TIMP_VENTASD' => $importe]);
        }
        DB::table('ventas')->insert($clave + $cabecera + ['NUME_VENTA' => $numero, 'RUCEMPRESA' => $ruc, 'FEMI_VENTA' => $fecha, 'HORAEMISION' => $hora,
            'cierre_caja' => $turno ? (string) $turno : null, 'TOTAL_VENTA' => $total, 'TDES_VENTA' => collect($lineas)->sum(fn ($l) => $l[3]['TDESC_VENTASD'] ?? 0), 'ESTA_VENTA' => 1]);
        foreach ($pagos as $forma => $monto) {
            DB::table('ventaformapago')->insert($clave + ['RUCEMPRESA' => $ruc, 'NUME_VENTAS' => $numero, 'ID_FPAGO' => (string) $forma, 'TMONT_FORMAP' => $monto]);
        }

        return $numero;
    }

    private function devolver(string $numero, string $fecha, int $turno, User $u, int $articulo, float $cantidad, float $monto, array $extra = []): void
    {
        $id = DB::table('devoluciones')->insertGetId($extra + ['ruc' => self::RUC, 'numero' => DB::table('devoluciones')->count() + 1, 'cod_documento' => '03', 'serie' => 'B001',
            'numero_venta' => $numero, 'total' => $monto, 'forma_pago_id' => 1, 'motivo' => 'No le gustó', 'user_id' => $u->id, 'autorizado_por' => $this->admin->id,
            'caja_turno_id' => $turno, 'created_at' => $fecha, 'updated_at' => $fecha]);
        DB::table('devolucion_detalle')->insert(['devolucion_id' => $id, 'item' => 1, 'cod_articulo' => $articulo, 'cantidad' => $cantidad, 'monto' => $monto]);
    }

    private function anular(string $numero, string $fecha, float $total, User $u, int $turno): void
    {
        DB::table('ventas')->where('NUME_VENTA', $numero)->update(['ESTA_VENTA' => 0]);
        DB::table('ventas_anuladas')->insert(['ruc' => self::RUC, 'cod_documento' => '03', 'serie' => 'B001', 'numero' => $numero, 'total' => $total,
            'motivo' => '=HYPERLINK("http://malo")', 'user_id' => $u->id, 'autorizado_por' => $this->admin->id, 'caja_turno_id' => $turno, 'created_at' => $fecha, 'updated_at' => $fecha]);
    }

    /** Una semana con de todo un poco. Vendido 1ª semana: 80 + 50 + 30 + 20 = 180; devuelto 10. */
    private function semana(): void
    {
        $this->venta('2026-12-01', '09:15:00', $this->turnoAna, [[$this->arroz, 10, 5], [$this->taza, 3, 10]], [1 => 50, 3 => 30]); // pago partido
        $this->venta('2026-12-02', '09:40:00', $this->turnoLuis, [[$this->taza, 6, 10, ['TDESC_VENTASD' => 10]]], [6 => 50]);          // crédito, con descuento
        $this->venta('2026-12-02 00:00:00', null, null, [[$this->arroz, 6, 5]], [], ['CREA_USUARIO' => 'CAJA VIEJA', 'ESTA_VENTA' => null]); // antigua
        $n = $this->venta('2026-12-07', '18:05:00', $this->turnoAna, [[$this->taza, 2, 10, ['PRECIO_LISTA' => 12]]], [1 => 20]);       // último día del rango
        $this->devolver($n, '2026-12-07 19:00:00', $this->turnoAna, $this->ana, $this->taza, 1, 10);
        $anulada = $this->venta('2026-12-03', '11:00:00', $this->turnoLuis, [[$this->arroz, 100, 5]], [1 => 500]);
        $this->anular($anulada, '2026-12-03 11:05:00', 500, $this->luis, $this->turnoLuis);
        $this->venta('2026-12-08', '10:00:00', $this->turnoAna, [[$this->arroz, 1, 5]], [1 => 5]); // fuera del rango
        // Otra empresa con la misma serie y número.
        $this->venta('2026-12-01', '09:00:00', null, [[$this->arroz, 1000, 9]], [1 => 9000], ['RUCEMPRESA' => self::OTRO_RUC, 'NUME_VENTA' => '1']);
    }

    private function reporte(string $query = self::RANGO)
    {
        return $this->actingAs($this->admin)->getJson("/api/reportes/ventas?{$query}")->assertOk();
    }

    public function test_solo_entra_quien_administra(): void
    {
        foreach (['', '/productos', '/exportar'] as $ruta) {
            $this->actingAs($this->ana)->getJson("/api/reportes/ventas{$ruta}?".self::RANGO.'&seccion=resumen')->assertForbidden();
        }
        $this->post('/logout');
        $this->getJson('/api/reportes/ventas?'.self::RANGO)->assertUnauthorized();
    }

    public function test_todas_las_secciones_suman_lo_mismo(): void
    {
        $this->semana();
        foreach ([self::RANGO, self::RANGO."&caja_id={$this->caja1}", self::RANGO."&user_id={$this->luis->id}"] as $filtro) {
            $r = $this->reporte($filtro)->json();
            $p = $this->getJson("/api/reportes/ventas/productos?{$filtro}")->assertOk()->json();
            $neto = $r['resumen']['neto'];
            foreach (['dias', 'semana', 'horas', 'cajeros', 'formas_pago'] as $s) {
                $this->assertEqualsWithDelta($neto, array_sum(array_column($r[$s], 'neto')), 0.001, "{$s} con {$filtro}");
            }
            $this->assertEqualsWithDelta($neto, array_sum(array_column($p['productos'], 'neto')) + $p['sin_detalle'], 0.001);
            $this->assertEqualsWithDelta($neto, array_sum(array_column($p['familias'], 'neto')) + $p['sin_detalle'], 0.001);
        }
    }

    public function test_resumen_sin_anuladas_y_con_devoluciones(): void
    {
        $this->semana();
        DB::table('cuentas_cobrar')->insert(['id' => 1, 'ruc' => self::RUC, 'cliente_id' => 1, 'cod_documento' => '03', 'serie' => 'B001', 'numero' => '2', 'monto' => 50, 'saldo' => 35,
            'emitida' => '2026-12-02', 'vence' => '2027-01-01']);
        DB::table('cobranzas')->insert(['ruc' => self::RUC, 'cuenta_id' => 1, 'caja_turno_id' => $this->turnoAna, 'user_id' => $this->ana->id, 'forma_pago_id' => 1, 'monto' => 15, 'created_at' => '2026-12-05 10:00:00']);

        $this->reporte()->assertJson(['resumen' => [
            'neto' => 170, 'vendido' => 180, 'ventas' => 4, 'ticket' => 45,
            'devoluciones' => ['cantidad' => 1, 'monto' => 10],
            'descuentos' => ['cantidad' => 1, 'monto' => 10],
            'anuladas' => ['cantidad' => 1, 'monto' => 500],
            'credito' => ['cantidad' => 1, 'monto' => 50],
            'cobranzas' => ['cantidad' => 1, 'monto' => 15],
        ]]);
        $this->assertSame(0, $this->reporte(self::RANGO."&user_id={$this->luis->id}")->json('resumen.cobranzas.cantidad'));
    }

    public function test_formas_de_pago_no_duplican_el_pago_partido(): void
    {
        $this->semana();
        $formas = collect($this->reporte()->json('formas_pago'))->keyBy('forma');
        $this->assertEquals([70, 10, 60], [$formas['Efectivo']['cobrado'], $formas['Efectivo']['devuelto'], $formas['Efectivo']['neto']]);
        $this->assertEquals(30, $formas['Yape']['cobrado']);
        $this->assertTrue($formas['Crédito']['credito']);
        $this->assertNull($formas['Sin forma de pago registrada']['id']);
        $this->assertEquals([30, 1], [$formas['Sin forma de pago registrada']['cobrado'], $formas['Sin forma de pago registrada']['operaciones']]);
    }

    public function test_la_devolucion_resta_el_dia_que_se_hizo(): void
    {
        $n = $this->venta('2026-11-10', '10:00:00', $this->turnoAna, [[$this->taza, 5, 10]], [6 => 50]);
        $this->devolver($n, '2026-12-02 16:00:00', $this->turnoLuis, $this->luis, $this->taza, 3, 30, ['aplicado_credito' => 20]);

        $this->assertEquals(50, $this->reporte('desde=2026-11-10&hasta=2026-11-10')->json('resumen.neto'));
        $r = $this->reporte()->json();
        $this->assertEquals(-30, $r['resumen']['neto']);
        $this->assertSame('Luis', $r['cajeros'][0]['cajero']);
        $this->assertSame([16, -30], [$r['horas'][0]['hora'], $r['horas'][0]['neto']]);
        $this->assertEquals(['Crédito' => 20, 'Efectivo' => 10], collect($r['formas_pago'])->pluck('devuelto', 'forma')->sortKeys()->all());

        // Si después se anula la venta entera, la devolución ya no tiene nada que restar.
        $this->anular($n, '2026-12-04 10:00:00', 50, $this->luis, $this->turnoLuis);
        $this->assertEquals(0, $this->reporte()->json('resumen.neto'));
    }

    public function test_por_cajero_con_ventas_antiguas(): void
    {
        $this->semana();
        // Sin turno, pero con el nombre de Ana: se le reconoce.
        $this->venta('2026-12-04', null, null, [[$this->taza, 1, 10]], [1 => 10], ['CREA_USUARIO' => 'Ana']);
        $this->venta('2026-12-04', null, null, [[$this->taza, 1, 7]], [1 => 7]);
        DB::table('autorizaciones')->insert(['ruc' => self::RUC, 'tipo' => 'descuento', 'solicitado_por' => $this->luis->id, 'autorizado_por' => $this->admin->id,
            'referencia' => 'B001-2', 'detalle' => 'Descuento de 17 %', 'created_at' => '2026-12-02 09:40:00']);

        $r = $this->reporte()->json();
        $c = collect($r['cajeros'])->keyBy('cajero');
        $this->assertEquals([100, 3, 1, 4], [$c['Ana']['neto'], $c['Ana']['ventas'], $c['Ana']['precios_cambiados'], $c['Ana']['rebaja_precios']]);
        $this->assertEquals([10, 1, 500, 1], [$c['Luis']['descuentos_manuales'], $c['Luis']['anuladas'], $c['Luis']['monto_anulado'], $c['Luis']['autorizaciones']]);
        $this->assertEquals(30, $c['CAJA VIEJA']['neto']);
        $this->assertEquals(7, $c['Sin cajero registrado']['neto']);
        $this->assertEquals(100, $this->reporte(self::RANGO."&user_id={$this->ana->id}")->json('resumen.neto'));

        $tipos = array_column($r['operaciones'], 'tipo');
        $this->assertSame(['devolucion', 'anulacion', 'descuento'], $tipos);
        $this->assertSame(['devolucion'], array_column($this->reporte(self::RANGO."&caja_id={$this->caja1}")->json('operaciones'), 'tipo'));
        $this->assertCount(2, $this->reporte(self::RANGO."&caja_id={$this->caja2}")->json('operaciones'));
    }

    public function test_el_descuento_de_promocion_no_es_manual(): void
    {
        $this->venta('2026-12-01', '09:00:00', $this->turnoAna, [
            [$this->arroz, 2, 5, ['TDESC_VENTASD' => 3, 'PROMOCION' => '2x1']], [$this->taza, 1, 10, ['TDESC_VENTASD' => 1]],
        ], [1 => 16]);
        $this->assertEquals([4, 3, 1], collect($this->reporte()->json('cajeros.0'))->only('descuentos', 'promociones', 'descuentos_manuales')->values()->all());
    }

    public function test_anulada_antigua_sin_registro_aparece_el_dia_de_la_venta(): void
    {
        $this->venta('2026-12-03', '11:00:00', $this->turnoAna, [[$this->taza, 1, 10]], [1 => 10], ['ESTA_VENTA' => 0]);
        $r = $this->reporte()->json();
        $this->assertEquals([0, 1, 10], [$r['resumen']['vendido'], $r['resumen']['anuladas']['cantidad'], $r['resumen']['anuladas']['monto']]);
        $this->assertSame('Sin motivo registrado', $r['operaciones'][0]['detalle']);
    }

    public function test_productos_y_familias(): void
    {
        $this->semana();
        $r = $this->actingAs($this->admin)->getJson('/api/reportes/ventas/productos?'.self::RANGO)->assertOk()->json();
        $p = collect($r['productos'])->keyBy('codigo');
        $this->assertEquals([10, 100, 10, 90], [$p['TAZ']['cantidad'], $p['TAZ']['vendido'], $p['TAZ']['devuelto'], $p['TAZ']['neto']]);
        $this->assertEquals([16, 80, 'Abarrotes'], [$p['ARR']['cantidad'], $p['ARR']['neto'], $p['ARR']['familia']]);
        $this->assertSame(['Sin familia', 'Abarrotes'], array_column($r['familias'], 'familia'));
        $this->assertEquals(0, $r['sin_detalle']);
    }

    public function test_dias_completos_y_promedio_por_dia_de_semana(): void
    {
        $this->semana();
        $r = $this->reporte('desde=2026-12-01&hasta=2026-12-31')->json();
        $this->assertCount(23, $r['dias']); // hasta hoy: los días que no llegaron no son días sin ventas
        $martes = $r['semana'][1];
        $this->assertEquals([2, 4, 85, 21.25], [$martes['dia_semana'], $martes['dias'], $martes['neto'], $martes['promedio']]);
        $this->assertSame([9, 10], array_slice(array_column($r['horas'], 'hora'), 0, 2));
        $this->assertNull(end($r['horas'])['hora']);
    }

    #[DataProvider('periodos')]
    public function test_periodo_anterior(string $desde, string $hasta, string $antesDesde, string $antesHasta): void
    {
        $this->assertSame([$antesDesde, $antesHasta], ReporteVentasController::periodoAnterior($desde, $hasta));
    }

    public static function periodos(): array
    {
        return [
            'hoy: mismo día de la semana pasada' => ['2026-12-23', '2026-12-23', '2026-12-16', '2026-12-16'],
            'hoy es día 1' => ['2026-12-01', '2026-12-01', '2026-11-24', '2026-11-24'],
            'esta semana' => ['2026-12-21', '2026-12-23', '2026-12-14', '2026-12-16'],
            'este mes hasta hoy' => ['2026-12-01', '2026-12-23', '2026-11-01', '2026-11-23'],
            'mes completo' => ['2026-02-01', '2026-02-28', '2026-01-01', '2026-01-31'],
            'mes más largo que el anterior' => ['2026-03-01', '2026-03-31', '2026-02-01', '2026-02-28'],
            'día 30 sin equivalente' => ['2026-03-01', '2026-03-30', '2026-02-01', '2026-02-28'],
            'año' => ['2026-01-01', '2026-12-31', '2025-01-01', '2025-12-31'],
            'tramo suelto' => ['2026-12-10', '2026-12-19', '2026-11-30', '2026-12-09'],
        ];
    }

    public function test_filtros_invalidos(): void
    {
        $caja = Caja::create(['ruc' => self::OTRO_RUC, 'nombre' => 'Ajena'])->id;
        $ajeno = User::factory()->create();
        $this->actingAs($this->admin);
        foreach (['', 'desde=2026-02-30&hasta=2026-03-01', "desde=2026-12-05&hasta=2026-12-01", 'desde=2025-01-01&hasta=2026-12-01', "desde='; DROP&hasta=2026-12-01",
            self::RANGO."&caja_id={$caja}", self::RANGO."&user_id={$ajeno->id}"] as $q) {
            $this->getJson("/api/reportes/ventas?{$q}")->assertUnprocessable();
        }
    }

    public function test_exporta_csv_para_excel_sin_formulas(): void
    {
        $this->semana();
        DB::table('articulos')->where('codarticulo', $this->taza)->update(['nombrearticulo' => '+Taza; "grande"']);
        $csv = function (string $seccion) {
            $r = $this->actingAs($this->admin)->get('/api/reportes/ventas/exportar?'.self::RANGO."&seccion={$seccion}&caja_id={$this->caja2}")->assertOk();
            $this->assertStringContainsString("ventas_{$seccion}_2026-12-01_2026-12-07_patio.csv", $r->headers->get('Content-Disposition'));
            $this->assertStringStartsWith("\xEF\xBB\xBF", $r->getContent());

            return $r->getContent();
        };
        $this->assertStringContainsString("\"'=HYPERLINK(\"\"http://malo\"\")\";500\r\n", $csv('operaciones'));
        $this->assertStringContainsString("TAZ;\"'+Taza; \"\"grande\"\"\";;6;50;0;50\r\n", $csv('productos'));
        foreach (['resumen', 'dias', 'semana', 'horas', 'cajeros', 'familias', 'control'] as $s) {
            $this->assertGreaterThan(1, substr_count($csv($s), "\r\n"), $s);
        }
        $this->getJson('/api/reportes/ventas/exportar?'.self::RANGO.'&seccion=otra')->assertUnprocessable();
    }

    /** De punta a punta: lo que graban el punto de venta, la anulación y la devolución es lo que lee el reporte. */
    public function test_lee_lo_que_graban_las_ventas_reales(): void
    {
        $almacen = $this->crearAlmacen(self::RUC);
        $this->ponerStock(self::RUC, $almacen, $this->taza, 100);
        $this->crearSerie(self::RUC, '12', 'T001');
        $caja = Caja::activasDe(self::RUC)->firstWhere('nombre', 'Mostrador');
        DB::table('caja_turnos')->where('caja_id', $caja->id)->update(['estado' => 'cerrado']);
        $this->actingAs($this->admin)->postJson('/api/caja/abrir', ['caja_id' => $caja->id, 'monto_apertura' => 100])->assertCreated();
        $vender = fn (float $cantidad, float $descuento, array $pagos) => $this->postJson('/api/ventas', [
            'cod_documento' => '12', 'seri_venta' => 'T001', 'almacen_id' => $almacen, 'descuento_global' => $descuento,
            'detalles' => [['cod_articulo' => $this->taza, 'cantidad' => $cantidad, 'precio_unitario' => 10, 'precio_editado' => true, 'descuento' => 0]],
            'pagos' => array_map(fn ($f, $m) => ['forma_pago_id' => $f, 'monto' => $m], array_keys($pagos), $pagos),
        ])->assertCreated()->json('venta.nume_venta');

        $a = $vender(5, 5, [3 => 20, 1 => 30]); // 45: Yape 20 + efectivo 25, con 5 de vuelto
        $b = $vender(2, 0, [1 => 20]);
        $this->postJson('/api/ventas/anular', ['cod_documento' => '12', 'serie' => 'T001', 'numero' => $b, 'motivo' => 'Se cobró dos veces'])->assertSuccessful();
        $this->postJson('/api/ventas/devolver', ['cod_documento' => '12', 'serie' => 'T001', 'numero' => $a, 'motivo' => 'Llegó rota', 'forma_pago_id' => 1,
            'items' => [['item' => 1, 'cantidad' => 1]], 'clave' => 'dev-1'])->assertSuccessful();

        $q = 'desde=2026-12-23&hasta=2026-12-23';
        $r = $this->reporte($q)->json();
        $this->assertEquals([36, 45, 9, 5, 20, 1], [$r['resumen']['neto'], $r['resumen']['vendido'], $r['resumen']['devoluciones']['monto'],
            $r['resumen']['descuentos']['monto'], $r['resumen']['anuladas']['monto'], $r['resumen']['ventas']]);
        $this->assertEquals(['Yape' => 20, 'Efectivo' => 16], collect($r['formas_pago'])->pluck('neto', 'forma')->all());
        $this->assertEquals(5, $r['cajeros'][0]['descuentos_manuales']);
        $this->assertEqualsCanonicalizing(['anulacion', 'devolucion'], collect($r['operaciones'])->pluck('tipo')->intersect(['anulacion', 'devolucion'])->values()->all());
        $p = $this->getJson("/api/reportes/ventas/productos?{$q}")->json();
        $this->assertEquals([4, 36, 0], [$p['productos'][0]['cantidad'], $p['productos'][0]['neto'], $p['sin_detalle']]);
    }
}
