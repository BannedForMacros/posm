<?php

namespace Tests\Feature\Caja;

use App\Services\ArqueoCaja;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\Concerns\CreaEsquemaNegocio;
use Tests\TestCase;

class TurnoCajaTest extends TestCase
{
    use CreaEsquemaNegocio;
    use RefreshDatabase;

    private const RUC = '20100070970';
    private const OTRO_RUC = '20117332714';

    private $user;
    private int $almacen;
    private int $articulo;

    protected function setUp(): void
    {
        parent::setUp();
        $this->crearEsquemaNegocio();
        [, $this->user] = $this->empresaConUsuario(self::RUC);
        $this->almacen = $this->crearAlmacen(self::RUC);
        $this->articulo = $this->crearArticulo(self::RUC);
        $this->ponerStock(self::RUC, $this->almacen, $this->articulo, 100);
        $this->crearSerie(self::RUC, '12', 'T001');
    }

    private function abrir(float $monto = 100, $user = null)
    {
        return $this->actingAs($user ?? $this->user)->postJson('/api/caja/abrir', ['monto_apertura' => $monto]);
    }

    private function vender(float $precio, array $pagos)
    {
        return $this->actingAs($this->user)->postJson('/api/ventas', [
            'cod_documento' => '12', 'seri_venta' => 'T001', 'almacen_id' => $this->almacen,
            'detalles' => [['cod_articulo' => $this->articulo, 'cantidad' => 1, 'precio_unitario' => $precio]],
            'pagos' => $pagos,
        ]);
    }

    public function test_sin_turno_abierto_no_se_puede_vender(): void
    {
        $this->vender(10, [])->assertUnprocessable()->assertJsonValidationErrors(['turno']);
        $this->assertSame(0, DB::table('ventas')->count());

        $this->actingAs($this->user)->getJson('/api/ventas/configuracion')->assertJsonPath('turno', null);
    }

    public function test_abrir_turno_valida_el_monto_y_no_permite_dos_abiertos(): void
    {
        $this->abrir(-5)->assertJsonValidationErrors(['monto_apertura']);
        $this->abrir(150)->assertCreated()->assertJsonPath('turno.monto_apertura', 150);
        $this->abrir(10)->assertJsonValidationErrors(['monto_apertura']);

        $this->actingAs($this->user)->getJson('/api/ventas/configuracion')->assertJsonPath('turno.monto_apertura', 150);
    }

    public function test_arqueo_agrupa_las_ventas_del_turno_por_forma_de_pago(): void
    {
        $turno = $this->abrir(100)->json('turno.id');
        $this->vender(30, [['forma_pago_id' => 1, 'monto' => 50]])->assertCreated();               // efectivo 30 (vuelto 20)
        $this->vender(40, [['forma_pago_id' => 3, 'monto' => 40]])->assertCreated();               // yape 40
        $this->vender(25, [['forma_pago_id' => 2, 'monto' => 15], ['forma_pago_id' => 1, 'monto' => 10]])->assertCreated();

        $this->assertDatabaseHas('ventas', ['NUME_VENTA' => '1', 'cierre_caja' => (string) $turno]);

        $actual = $this->actingAs($this->user)->getJson('/api/caja/turno-actual')->assertOk()->json('turno');
        $formas = collect($actual['resumen']['formas'])->keyBy('id');

        $this->assertSame(3, $actual['resumen']['ventas']);
        $this->assertEquals(95, $actual['resumen']['total']);
        $this->assertEquals(40, $formas[1]['monto']);   // 30 + 10
        $this->assertEquals(15, $formas[2]['monto']);
        $this->assertEquals(40, $formas[3]['monto']);
        $this->assertEquals(140, $actual['resumen']['efectivo_esperado']); // 100 apertura + 40
    }

    public function test_cerrar_con_conteo_de_billetes_y_monedas_cuadrado(): void
    {
        $this->abrir(50);
        $this->vender(20.5, [['forma_pago_id' => 1, 'monto' => 20.5]])->assertCreated();

        // Esperado: 70.50 = 1×50 + 1×20 + 1×0.5
        $this->actingAs($this->user)->postJson('/api/caja/cerrar', ['denominaciones' => ['50' => 1, '20' => 1, '0.5' => 1]])
            ->assertOk()
            ->assertJsonPath('turno.estado', 'cerrado')
            ->assertJsonPath('turno.efectivo_contado', 70.5)
            ->assertJsonPath('turno.diferencia', 0);

        $this->vender(10, [])->assertJsonValidationErrors(['turno']); // ya no hay turno abierto
    }

    public function test_un_faltante_exige_explicar_el_motivo(): void
    {
        $this->abrir(100);

        $this->actingAs($this->user)->postJson('/api/caja/cerrar', ['efectivo_contado' => 90])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['observacion'])
            ->assertJsonPath('errors.observacion.0', fn ($m) => str_contains($m, 'faltante de S/ 10.00'));

        $this->actingAs($this->user)->postJson('/api/caja/cerrar', ['efectivo_contado' => 90, 'observacion' => 'Pago a proveedor de agua'])
            ->assertOk()
            ->assertJsonPath('turno.diferencia', -10);
    }

    public function test_el_cierre_congela_el_resumen(): void
    {
        $turno = $this->abrir(0)->json('turno.id');
        $this->vender(10, [])->assertCreated();
        $this->actingAs($this->user)->postJson('/api/caja/cerrar', ['efectivo_contado' => 10])->assertOk();

        // Una venta posterior (otro turno) no altera el resumen cerrado.
        $this->abrir(0);
        $this->vender(99, [])->assertCreated();

        $this->actingAs($this->user)->getJson("/api/caja/turnos/{$turno}")
            ->assertOk()
            ->assertJsonPath('resumen.ventas', 1)
            ->assertJsonPath('resumen.total', 10);
    }

    public function test_historial_solo_de_la_empresa_y_cerrar_sin_turno(): void
    {
        [, $ajeno] = $this->empresaConUsuario(self::OTRO_RUC, 'Otra');
        $idAjeno = $this->abrir(10, $ajeno)->json('turno.id');
        $this->abrir(20);

        $historial = $this->actingAs($this->user)->getJson('/api/caja/turnos')->assertOk()->json();
        $this->assertCount(1, $historial);
        $this->assertSame($this->user->name, $historial[0]['cajero']);
        $this->actingAs($this->user)->getJson("/api/caja/turnos/{$idAjeno}")->assertNotFound();

        $this->actingAs($this->user)->postJson('/api/caja/cerrar', ['efectivo_contado' => 20])->assertOk();
        $this->actingAs($this->user)->postJson('/api/caja/cerrar', ['efectivo_contado' => 20])->assertUnprocessable();
    }

    public function test_total_de_denominaciones(): void
    {
        $this->assertSame(388.8, ArqueoCaja::totalDenominaciones(['200' => 1, '100' => 1, '50' => 1, '20' => 1, '10' => 1, '5' => 1, '2' => 1, '1' => 1, '0.5' => 1, '0.2' => 1, '0.1' => 1]));
        $this->assertSame(0.0, ArqueoCaja::totalDenominaciones(['200' => -3]));
    }
}
