<?php

namespace Tests\Feature\Reportes;

use App\Models\Caja;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\Concerns\CreaEsquemaNegocio;
use Tests\TestCase;

class DashboardTest extends TestCase
{
    use CreaEsquemaNegocio;
    use RefreshDatabase;

    private const RUC = '20100070970';

    private $empresa;
    private User $admin;
    private User $cajera;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo('2026-12-23 12:00:00');
        $this->crearEsquemaNegocio();
        [$this->empresa, $this->admin] = $this->empresaConUsuario(self::RUC);
        $this->cajera = User::factory()->create(['ruc' => null, 'name' => 'Ana']);
        $this->empresa->users()->attach($this->cajera->id, ['rol' => 'operador', 'activo' => true]);
    }

    private function venta(string $numero, string $fecha, float $total, array $pagos, array $extra = []): void
    {
        $clave = ['COD_DOCUMENTO' => '03', 'SERI_VENTA' => 'B001', 'RUCEMPRESA' => self::RUC];
        DB::table('ventas')->insert($clave + $extra + ['NUME_VENTA' => $numero, 'FEMI_VENTA' => $fecha, 'TOTAL_VENTA' => $total, 'RAZONSOCIALCLI' => "Cliente {$numero}", 'CODIGOSUCURSAL' => '0000', 'ESTA_VENTA' => 1]);
        $art = DB::table('articulos')->where('codigo', 'ARR')->value('codarticulo') ?? $this->crearArticulo(self::RUC, ['codigo' => 'ARR', 'nombrearticulo' => 'Arroz']);
        DB::table('ventasdetalle')->insert($clave + ['NUME_VENTA' => $numero, 'COD_ARTICULO' => (string) $art, 'CANT_VENTASD' => $total / 10, 'PUNI_VENTASD' => 10, 'TIMP_VENTASD' => $total]);
        foreach ($pagos as $forma => $monto) {
            DB::table('ventaformapago')->insert($clave + ['NUME_VENTAS' => $numero, 'ID_FPAGO' => (string) $forma, 'TMONT_FORMAP' => $monto]);
        }
    }

    public function test_no_cuenta_anuladas_ni_duplica_el_pago_partido(): void
    {
        $this->venta('1', '2026-12-05', 100, [1 => 60, 3 => 40]);
        $this->venta('2', '2026-12-05', 50, [1 => 50], ['ESTA_VENTA' => null]);
        $this->venta('3', '2026-12-06', 900, [1 => 900], ['ESTA_VENTA' => 0]);

        $d = $this->actingAs($this->admin)->getJson('/api/dashboard/graficos?mes=12&anio=2026')->assertOk()->json('data');
        $this->assertEquals([150, 2, 75, 2], [$d['stats']['total_ventas'], $d['stats']['total_transacciones'], $d['stats']['promedio_venta'], $d['stats']['clientes_unicos']]);
        $this->assertEquals(['Efectivo' => 110, 'Yape' => 40], array_column($d['ventasPorFormaPago'], 'MontoTotal', 'FormaPago'));
        $this->assertEquals([['Dia' => 5, 'MontoTotal' => 150]], $d['ventasPorDia']);
        $this->assertEquals([['Articulo' => 'Arroz', 'CantidadVendida' => 15, 'MontoTotal' => 150]], $d['topArticulos']);
        $this->assertEquals(150, $d['ventasPorSucursal'][0]['MontoTotal']);
        $this->getJson('/api/dashboard/graficos?mes=13')->assertUnprocessable();
    }

    public function test_periodo_predeterminado(): void
    {
        $abrir = fn () => $this->actingAs($this->admin)->getJson('/api/dashboard/graficos?predeterminado=1')->assertOk();
        $abrir()->assertJson(['periodo' => ['mes' => 12, 'anio' => 2026], 'anios' => [2026]]); // sin ventas: el actual

        $this->venta('1', '2025-06-15', 10, [1 => 10]);
        $this->venta('2', '2026-12-20', 10, [1 => 10], ['ESTA_VENTA' => 0]);
        $abrir()->assertJson(['periodo' => ['mes' => 6, 'anio' => 2025], 'anios' => [2026, 2025]]);

        $this->venta('3', '2026-12-20', 30, [1 => 30]);
        $abrir()->assertJson(['periodo' => ['mes' => 12, 'anio' => 2026], 'data' => ['stats' => ['total_ventas' => 30]]]);
    }

    public function test_con_cierre_a_ciegas_la_cajera_no_recibe_montos(): void
    {
        $this->venta('1', '2026-12-05', 777, [1 => 777]);
        $caja = Caja::activasDe(self::RUC)->first();
        $ver = fn (User $u) => $this->actingAs($u)->getJson('/api/dashboard/graficos?mes=12&anio=2026')->assertOk();

        $ver($this->cajera)->assertJson(['restringido' => false, 'administra' => false]);
        $caja->update(['cierre_ciego' => true]);
        $r = $ver($this->cajera)->assertExactJson(['success' => true, 'restringido' => true, 'data' => null]);
        $this->assertStringNotContainsString('777', $r->getContent());
        $ver($this->admin)->assertJson(['restringido' => false, 'data' => ['stats' => ['total_ventas' => 777]]]);

        // El turno se abrió a ciegas y así sigue, aunque hoy la caja ya no lo pida.
        $caja->update(['cierre_ciego' => false]);
        $turno = $this->abrirTurno($this->cajera, self::RUC);
        DB::table('caja_turnos')->where('id', $turno)->update(['cierre_ciego' => true]);
        $ver($this->cajera)->assertJson(['restringido' => true]);
    }

    /** Lo de ahora, sin importar el periodo que se mire. */
    private function ahora(?User $u = null): array
    {
        return $this->actingAs($u ?? $this->admin)->getJson('/api/dashboard/graficos?mes=12&anio=2026')->assertOk()->json('data');
    }

    public function test_hoy_se_compara_con_el_mismo_dia_de_la_semana_pasada(): void
    {
        $this->venta('1', '2026-12-23', 100, [1 => 100], ['HORAEMISION' => '09:15:00']);
        $this->venta('2', '2026-12-23', 50, [1 => 50], ['HORAEMISION' => '11:00:00']);
        $this->venta('3', '2026-12-23', 999, [1 => 999], ['HORAEMISION' => '11:30:00', 'ESTA_VENTA' => 0]);
        $this->venta('4', '2026-12-22', 700, [1 => 700], ['HORAEMISION' => '10:00:00']); // ayer no entra
        $this->venta('5', '2026-12-16', 80, [1 => 80], ['HORAEMISION' => '10:00:00']);

        $hoy = $this->ahora()['hoy'];
        $this->assertEquals(['2026-12-23', 150, 2, 75], [$hoy['fecha'], $hoy['neto'], $hoy['ventas'], $hoy['ticket']]);
        $this->assertEquals([9 => 100, 10 => 0, 11 => 50], array_column($hoy['horas'], 'neto', 'hora'));
        $this->assertEquals(['2026-12-16', 80, 1], [$hoy['semana_pasada']['fecha'], $hoy['semana_pasada']['neto'], $hoy['semana_pasada']['ventas']]);

        $dias = $this->ahora()['dias'];
        $this->assertCount(23, $dias, 'Todos los días del mes hasta hoy, con y sin ventas');
        $this->assertEquals([0, 150], [$dias[0]['neto'], $dias[22]['neto']]);
        $this->assertNull($this->getJson('/api/dashboard/graficos?anio=2026')->json('data.dias'));
    }

    public function test_cajas_abiertas_y_libres(): void
    {
        $caja = Caja::activasDe(self::RUC)->first();
        Caja::create(['ruc' => self::RUC, 'nombre' => 'Caja 2', 'comprobante_defecto' => '03']);
        Caja::create(['ruc' => self::RUC, 'nombre' => 'Vieja', 'comprobante_defecto' => '03', 'estado' => false]);
        $turno = $this->abrirTurno($this->cajera, self::RUC, 40);
        DB::table('caja_turnos')->where('id', $turno)->update(['caja_id' => $caja->id]);
        $this->venta('1', '2026-12-23', 60, [1 => 60], ['cierre_caja' => (string) $turno]);

        $cajas = $this->ahora()['cajas'];
        $this->assertSame([$caja->nombre, 'Caja 2'], array_column($cajas, 'nombre'));
        $this->assertEquals(['Ana', 1, 60, 100], [$cajas[0]['cajero'], $cajas[0]['ventas'], $cajas[0]['vendido'], $cajas[0]['efectivo']]);
        $this->assertNull($cajas[1]['cajero']);
    }

    public function test_por_agotarse_y_fichas_de_los_mas_vendidos(): void
    {
        $almacen = $this->crearAlmacen(self::RUC);
        $otro = $this->crearAlmacen(self::RUC, 'Trastienda');
        $crear = function (string $nombre, float $minimo, float $stock, array $extra = []) use ($almacen) {
            $cod = $this->crearArticulo(self::RUC, ['nombrearticulo' => $nombre, 'stockminimo' => $minimo] + $extra);
            $this->ponerStock(self::RUC, $almacen, $cod, $stock);

            return $cod;
        };
        $crear('Sobra', 5, 20);
        $crear('Justo', 5, 5);
        $crear('Agotado', 0, 0);
        $crear('Descontinuado', 5, 0, ['estado' => 0]);
        $this->ponerStock(self::RUC, $otro, $crear('En dos almacenes', 5, 3), 10);
        $this->crearArticulo(self::RUC, ['nombrearticulo' => 'Sin inventario', 'stockminimo' => 5]);

        $r = $this->ahora()['porAgotarse'];
        $this->assertSame(['Agotado', 'Justo'], array_column($r['articulos'], 'nombre'));
        $this->assertSame([2, 1], [$r['total'], $r['agotados']]);

        $this->venta('1', '2026-12-05', 20, [1 => 20]);
        DB::table('articulos')->where('codigo', 'ARR')->update(['foto' => 'articulos/arroz.jpg']);
        $this->assertStringContainsString('/foto?v=', $this->ahora()['fichas']['Arroz']['foto']);

        // Una empresa que no controla stock no recibe avisos de stock.
        Caja::activasDe(self::RUC)->each->update(['vender_sin_stock' => true]);
        $this->assertNull($this->ahora()['porAgotarse']);
    }

    public function test_lo_de_ahora_no_mezcla_empresas(): void
    {
        [, $ajeno] = $this->empresaConUsuario('20600000001', 'Otra');
        $almacen = $this->crearAlmacen(self::RUC);
        $this->ponerStock(self::RUC, $almacen, $this->crearArticulo(self::RUC, ['nombrearticulo' => 'Mío']), 0);
        $this->abrirTurno($this->cajera, self::RUC);
        $this->venta('1', '2026-12-23', 60, [1 => 60], ['HORAEMISION' => '09:00:00']);
        $this->venta('2', '2027-05-01', 60, [1 => 60]); // fecha futura mal digitada

        $mia = $this->ahora();
        $this->assertSame(['1'], array_column($mia['ultimasVentas'], 'NUME_VENTA'));
        $this->assertSame(['Ana'], array_column($mia['cajas'], 'cajero'));

        $suya = $this->ahora($ajeno);
        $this->assertEquals([0, 0, []], [$suya['hoy']['neto'], $suya['hoy']['ventas'], $suya['ultimasVentas']]);
        $this->assertSame([], $suya['porAgotarse']['articulos']);
        $this->assertSame([], array_filter(array_column($suya['cajas'], 'cajero')));
    }
}
