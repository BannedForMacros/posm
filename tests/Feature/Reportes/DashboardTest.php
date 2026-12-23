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
}
