<?php

namespace Tests\Feature\Caja;

use App\Models\Caja;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Tests\Concerns\CreaEsquemaNegocio;
use Tests\TestCase;

class CajaConfigurableTest extends TestCase
{
    use CreaEsquemaNegocio;
    use RefreshDatabase;

    private const RUC = '20100070970';
    private const OTRO_RUC = '20117332714';

    private $empresa;
    private $admin;
    private $cajera;
    private int $almacen;
    private int $articulo;
    private Caja $caja;

    protected function setUp(): void
    {
        parent::setUp();
        $this->crearEsquemaNegocio();
        [$this->empresa, $this->admin] = $this->empresaConUsuario(self::RUC);
        $this->cajera = $this->operador('Ana');
        $this->almacen = $this->crearAlmacen(self::RUC);
        $this->articulo = $this->crearArticulo(self::RUC);
        $this->ponerStock(self::RUC, $this->almacen, $this->articulo, 100);
        $this->crearSerie(self::RUC, '12', 'T001');
        $this->crearSerie(self::RUC, '12', 'T002');
        $this->caja = Caja::activasDe(self::RUC)->first();
    }

    private function operador(string $nombre): User
    {
        $u = User::factory()->create(['ruc' => null, 'name' => $nombre]);
        $this->empresa->users()->attach($u->id, ['rol' => 'operador', 'activo' => true]);

        return $u;
    }

    private function abrir(User $u, float $monto = 100, ?int $caja = null)
    {
        return $this->actingAs($u)->postJson('/api/caja/abrir', ['caja_id' => $caja ?? $this->caja->id, 'monto_apertura' => $monto]);
    }

    private function vender(User $u, float $precio, array $extra = [])
    {
        return $this->actingAs($u)->postJson('/api/ventas', [
            'cod_documento' => '12', 'seri_venta' => 'T001', 'almacen_id' => $this->almacen,
            'detalles' => [['cod_articulo' => $this->articulo, 'cantidad' => 1, 'precio_unitario' => $precio]],
            'pagos' => [['forma_pago_id' => 1, 'monto' => $precio]], ...$extra,
        ]);
    }

    public function test_abrir_sin_indicar_el_monto_se_rechaza_en_vez_de_abrir_en_cero(): void
    {
        $this->actingAs($this->cajera)->postJson('/api/caja/abrir', ['caja_id' => $this->caja->id])
            ->assertJsonValidationErrors(['monto_apertura']);
        $this->actingAs($this->cajera)->postJson('/api/caja/abrir', ['caja_id' => $this->caja->id, 'monto_apertura' => null])
            ->assertJsonValidationErrors(['monto_apertura']);
        $this->abrir($this->cajera, 0)->assertCreated(); // el cero dicho a propósito sí vale
    }

    public function test_cerrar_sin_contar_se_rechaza(): void
    {
        $this->abrir($this->cajera, 0);
        $cerrar = fn (array $d) => $this->actingAs($this->cajera)->postJson('/api/caja/cerrar', $d);
        $cerrar([])->assertJsonValidationErrors(['efectivo_contado']);
        $cerrar(['denominaciones' => ['20' => 0]])->assertJsonValidationErrors(['efectivo_contado']);
        $cerrar(['denominaciones' => ['300' => 1], 'efectivo_contado' => 0])->assertJsonValidationErrors(['denominaciones']);
        $cerrar(['efectivo_contado' => 0])->assertOk();
    }

    public function test_al_reabrir_se_ve_con_cuanto_cerro_el_turno_anterior(): void
    {
        $this->abrir($this->cajera, 80);
        $this->actingAs($this->cajera)->postJson('/api/caja/cerrar', ['efectivo_contado' => 80])->assertOk();

        $this->actingAs($this->admin)->getJson('/api/caja/turno-actual')
            ->assertJsonPath('turno', null)
            ->assertJsonPath('cajas.0.ultimo_cierre.contado', 80)
            ->assertJsonPath('cajas.0.ultimo_cierre.cajero', 'Ana');
    }

    public function test_una_caja_solo_admite_un_turno_abierto(): void
    {
        $this->abrir($this->cajera)->assertCreated();
        $maria = $this->operador('María');
        $this->abrir($maria)->assertJsonValidationErrors(['caja_id'])
            ->assertJsonPath('errors.caja_id.0', fn ($m) => str_contains($m, 'la tiene abierta Ana'));

        $otra = Caja::create(['ruc' => self::RUC, 'nombre' => 'Caja 2']);
        $this->abrir($maria, 50, $otra->id)->assertCreated();
    }

    public function test_no_se_puede_abrir_la_caja_de_otra_empresa(): void
    {
        $ajena = Caja::activasDe(self::OTRO_RUC)->first();
        $this->abrir($this->cajera, 10, $ajena->id)->assertJsonValidationErrors(['caja_id']);
    }

    public function test_ingresos_y_retiros_entran_al_arqueo(): void
    {
        $this->abrir($this->cajera, 100);
        $this->vender($this->cajera, 30)->assertCreated();
        $mover = fn (array $d) => $this->actingAs($this->cajera)->postJson('/api/caja/movimientos', $d);

        $mover(['tipo' => 'ingreso', 'monto' => 20, 'motivo' => 'Sencillo del dueño'])->assertCreated();
        $mover(['tipo' => 'retiro', 'monto' => 45.5, 'motivo' => 'Pago de agua'])->assertCreated()
            ->assertJsonPath('turno.resumen.efectivo_esperado', 104.5); // 100 + 30 + 20 − 45.50

        $mover(['tipo' => 'retiro', 'monto' => 500, 'motivo' => 'Depósito'])->assertJsonValidationErrors(['monto']);
        $mover(['tipo' => 'retiro', 'monto' => 5, 'motivo' => ' '])->assertJsonValidationErrors(['motivo']);
        $this->assertSame(2, DB::table('caja_movimientos')->count());

        $this->actingAs($this->cajera)->postJson('/api/caja/cerrar', ['efectivo_contado' => 104.5])
            ->assertOk()->assertJsonPath('turno.diferencia', 0);
    }

    public function test_el_arqueo_no_suma_pagos_de_otra_empresa_con_la_misma_serie_y_numero(): void
    {
        [, $ajeno] = $this->empresaConUsuario(self::OTRO_RUC, 'Otra');
        $almacen = $this->crearAlmacen(self::OTRO_RUC, 'Ajeno');
        $art = $this->crearArticulo(self::OTRO_RUC);
        $this->ponerStock(self::OTRO_RUC, $almacen, $art, 10);
        $this->crearSerie(self::OTRO_RUC, '12', 'T001');
        $this->actingAs($ajeno)->postJson('/api/caja/abrir', ['monto_apertura' => 0])->assertCreated();
        $this->vender($ajeno, 500, ['almacen_id' => $almacen, 'detalles' => [['cod_articulo' => $art, 'cantidad' => 1, 'precio_unitario' => 500]]])->assertCreated();

        $this->abrir($this->cajera, 0);
        $this->vender($this->cajera, 10)->assertCreated(); // también T001-1

        $this->actingAs($this->cajera)->getJson('/api/caja/turno-actual')
            ->assertJsonPath('turno.resumen.efectivo_ventas', 10)
            ->assertJsonPath('turno.efectivo_esperado', 10);
        $this->actingAs($this->cajera)->getJson('/api/ventas/formas-pago/12/T001/1')->assertJsonCount(1)
            ->assertJsonPath('0.FORMA_PAGO', 'Efectivo');
        $this->actingAs($this->cajera)->getJson('/api/ventas/detalles/12/T001/1')->assertJsonCount(1)
            ->assertJsonPath('0.nombrearticulo', 'Artículo de prueba');
    }

    public function test_a_ciegas_la_cajera_nunca_recibe_lo_esperado_ni_la_diferencia(): void
    {
        $this->caja->update(['cierre_ciego' => true]);
        $turno = $this->abrir($this->cajera, 100)->json('turno.id');
        $this->vender($this->cajera, 30)->assertCreated();

        $visto = $this->actingAs($this->cajera)->getJson('/api/caja/turno-actual')->json('turno');
        $this->assertTrue($visto['a_ciegas']);
        $this->assertNull($visto['efectivo_esperado']);
        $this->assertArrayNotHasKey('efectivo_esperado', $visto['resumen']);
        $this->assertArrayNotHasKey('formas', $visto['resumen']);

        // Un retiro grande no se rechaza: el rechazo le diría cuánto hay.
        $this->actingAs($this->cajera)->postJson('/api/caja/movimientos', ['tipo' => 'retiro', 'monto' => 9000, 'motivo' => 'Prueba'])->assertCreated();
        DB::table('caja_movimientos')->delete();

        // Falta dinero: cierra sin pedirle explicación y sin decírselo.
        $this->actingAs($this->cajera)->postJson('/api/caja/cerrar', ['efectivo_contado' => 90])
            ->assertOk()->assertJsonPath('turno.diferencia', null);
        $this->actingAs($this->cajera)->get("/caja/turnos/{$turno}/imprimir")->assertOk()->assertDontSee('Esperado')->assertDontSee('Faltante');

        $this->actingAs($this->admin)->getJson("/api/caja/turnos/{$turno}")->assertJsonPath('diferencia', -40);

        // Apagar el cierre a ciegas no revela los turnos que ya se cerraron así.
        $this->caja->update(['cierre_ciego' => false]);
        $this->actingAs($this->cajera)->getJson("/api/caja/turnos/{$turno}")->assertJsonPath('diferencia', null)->assertJsonPath('efectivo_esperado', null);
        $this->actingAs($this->admin)->get("/caja/turnos/{$turno}/imprimir")->assertOk()->assertSee('Faltante')->assertSee('S/ 40.00');
    }

    public function test_quien_administra_cierra_el_turno_que_otro_dejo_abierto(): void
    {
        $turno = $this->abrir($this->cajera, 50)->json('turno.id');
        $maria = $this->operador('María');
        $this->actingAs($maria)->postJson("/api/caja/turnos/{$turno}/cerrar", ['efectivo_contado' => 50])->assertForbidden();
        $this->actingAs($this->admin)->postJson("/api/caja/turnos/{$turno}/cerrar", ['efectivo_contado' => 50])
            ->assertOk()->assertJsonPath('turno.cerrado_por', $this->admin->name);
        $this->abrir($maria)->assertCreated();
    }

    public function test_la_caja_fija_la_serie_y_el_almacen(): void
    {
        $this->caja->update(['serie_ticket' => 'T002', 'almacen_id' => $this->almacen]);
        $this->abrir($this->cajera);

        $this->actingAs($this->cajera)->getJson('/api/ventas/configuracion')
            ->assertJsonPath('tipos.2.serie', 'T002')->assertJsonPath('tipos.0.serie', null)
            ->assertJsonPath('caja.almacen.id', $this->almacen);
        $this->vender($this->cajera, 10)->assertJsonValidationErrors(['seri_venta']);
        $this->vender($this->cajera, 10, ['seri_venta' => 'T002'])->assertCreated();

        $otro = $this->crearAlmacen(self::RUC, 'Depósito');
        $this->ponerStock(self::RUC, $otro, $this->articulo, 5);
        $this->vender($this->cajera, 10, ['seri_venta' => 'T002', 'almacen_id' => $otro])->assertJsonValidationErrors(['almacen_id']);
    }

    public function test_reintentar_el_mismo_cobro_no_duplica_la_venta(): void
    {
        $this->abrir($this->cajera);
        $primera = $this->vender($this->cajera, 10, ['clave' => 'abc'])->assertCreated()->json('venta');
        $segunda = $this->vender($this->cajera, 10, ['clave' => 'abc'])->assertOk()->json('venta');
        $this->assertEquals($primera, $segunda);
        $this->vender($this->cajera, 25, ['clave' => 'abc'])->assertJsonValidationErrors(['clave']); // cambió el carrito
        $this->assertSame(1, DB::table('ventas')->count());
        $this->assertEquals(99, DB::table('inventario')->value('stock'));
        $this->vender($this->cajera, 10, ['clave' => 'otra'])->assertCreated();
    }

    public function test_vender_sin_stock_solo_si_la_caja_lo_permite(): void
    {
        $nuevo = $this->crearArticulo(self::RUC); // nunca inventariado
        $detalle = ['detalles' => [['cod_articulo' => $nuevo, 'cantidad' => 2, 'precio_unitario' => 5]], 'pagos' => []];
        $this->abrir($this->cajera);
        $this->vender($this->cajera, 10, $detalle)->assertJsonValidationErrors(['detalles']);

        $this->caja->update(['vender_sin_stock' => true]);
        $this->vender($this->cajera, 10, $detalle)->assertCreated();
        $this->assertEquals(-2, DB::table('inventario')->where('cod_articulo', $nuevo)->value('stock'));
    }

    public function test_solo_quien_administra_configura_y_no_se_cambia_con_turno_abierto(): void
    {
        $datos = ['nombre' => 'Caja 1', 'comprobante_defecto' => '03', 'cierre_ciego' => true, 'vender_sin_stock' => false, 'estado' => true, 'fondo_sugerido' => 100];
        $this->actingAs($this->cajera)->getJson('/api/cajas')->assertForbidden();
        $this->actingAs($this->cajera)->postJson('/api/ventas/series', ['cod_documento' => '03', 'serie' => 'B001'])->assertForbidden();
        $this->actingAs($this->cajera)->putJson("/api/cajas/{$this->caja->id}", $datos)->assertForbidden();

        $this->abrir($this->cajera);
        $this->actingAs($this->admin)->putJson("/api/cajas/{$this->caja->id}", $datos)->assertUnprocessable();
        $this->actingAs($this->cajera)->postJson('/api/caja/cerrar', ['efectivo_contado' => 100])->assertOk();
        $this->actingAs($this->admin)->putJson("/api/cajas/{$this->caja->id}", $datos)->assertOk()->assertJsonPath('caja.nombre', 'Caja 1');

        $this->actingAs($this->admin)->putJson("/api/cajas/{$this->caja->id}", [...$datos, 'estado' => false])->assertJsonValidationErrors(['estado']);
        $this->actingAs($this->admin)->putJson("/api/cajas/{$this->caja->id}", [...$datos, 'serie_boleta' => 'B999'])->assertJsonValidationErrors(['serie_boleta']);
        [, $ajeno] = $this->empresaConUsuario(self::OTRO_RUC, 'Otra');
        $this->actingAs($ajeno)->putJson("/api/cajas/{$this->caja->id}", $datos)->assertNotFound();
    }

    public function test_el_catalogo_usa_el_ultimo_precio_vendido_y_ordena_por_ventas(): void
    {
        DB::table('familia')->insert(['ruc' => self::RUC, 'codfamilia' => '001', 'familia' => 'COCINA', 'estado' => 1]);
        DB::table('articulos')->where('codarticulo', $this->articulo)->update(['codfamilia' => '001']);
        $sinVentas = $this->crearArticulo(self::RUC);
        $this->abrir($this->cajera);
        $this->vender($this->cajera, 7.5)->assertCreated();
        DB::table('ventas')->update(['HORAEMISION' => '08:00:00']);
        // Un precio cambiado para un cliente (con permiso) no pasa a ser el precio de todos.
        $this->caja->update(['permite_cambiar_precio' => true]);
        $this->vender($this->cajera, 8.9)->assertCreated();
        DB::table('ventas')->where('NUME_VENTA', '2')->update(['HORAEMISION' => '09:00:00']);

        $cat = collect($this->actingAs($this->cajera)->getJson("/api/ventas/catalogo?almacen_id={$this->almacen}")->assertOk()->json())->keyBy('codarticulo');
        $this->assertEquals(7.5, $cat[$this->articulo]['precio']);
        $this->assertSame('ultima_venta', $cat[$this->articulo]['precio_origen']);
        $this->assertEquals(2, $cat[$this->articulo]['vendidos']);
        $this->assertSame('Cocina', $cat[$this->articulo]['familia']);
        $this->assertNull($cat[$sinVentas]['precio']);

        // El precio de una caja (otra unidad) o una fecha futura mal digitada no alteran el catálogo.
        $this->vender($this->cajera, 120)->assertCreated();
        DB::table('ventas')->where('NUME_VENTA', '3')->update(['HORAEMISION' => '10:00:00']);
        DB::table('ventasdetalle')->where('NUME_VENTA', '3')->update(['COD_UNIDADM' => '99']);
        $this->vender($this->cajera, 1)->assertCreated();
        DB::table('ventas')->where('NUME_VENTA', '4')->update(['FEMI_VENTA' => '2062-12-01', 'ESTA_VENTA' => 0]);
        $cat = collect($this->actingAs($this->cajera)->getJson("/api/ventas/catalogo?almacen_id={$this->almacen}")->json())->keyBy('codarticulo');
        $this->assertEquals(7.5, $cat[$this->articulo]['precio']);
    }

    public function test_foto_del_articulo_es_privada_de_la_empresa(): void
    {
        Storage::fake('local');
        $url = "/api/articulos-manage/{$this->articulo}/foto";
        $this->actingAs($this->admin)->postJson($url, ['foto' => UploadedFile::fake()->create('x.pdf', 10, 'application/pdf')])->assertJsonValidationErrors(['foto']);
        $this->actingAs($this->admin)->postJson($url, ['foto' => UploadedFile::fake()->image('x.jpg')])->assertOk();
        $this->actingAs($this->cajera)->get($url)->assertOk();
        [, $ajeno] = $this->empresaConUsuario(self::OTRO_RUC, 'Otra');
        $this->actingAs($ajeno)->get($url)->assertNotFound();
    }
}
