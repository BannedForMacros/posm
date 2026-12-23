<?php

namespace Tests\Feature\Ventas;

use App\Models\Caja;
use App\Models\Cliente;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Tests\Concerns\CreaEsquemaNegocio;
use Tests\TestCase;

/** Descuentos, precios, crédito, ventas en espera y cotizaciones. */
class PermisosDeVentaTest extends TestCase
{
    use CreaEsquemaNegocio;
    use RefreshDatabase;

    private const RUC = '20100070970';
    private $admin;
    private $cajera;
    private Caja $caja;
    private int $almacen;
    private int $art;

    protected function setUp(): void
    {
        parent::setUp();
        $this->crearEsquemaNegocio();
        [$empresa, $this->admin] = $this->empresaConUsuario(self::RUC);
        $this->cajera = User::factory()->create(['ruc' => null, 'name' => 'Ana']);
        $empresa->users()->attach($this->cajera->id, ['rol' => 'operador', 'activo' => true]);
        DB::table('empresa_user')->where('user_id', $this->admin->id)->update(['pin' => Hash::make('4821')]);
        $this->almacen = $this->crearAlmacen(self::RUC);
        $this->art = $this->crearArticulo(self::RUC, ['nombrearticulo' => 'Arroz']);
        $this->ponerStock(self::RUC, $this->almacen, $this->art, 100);
        $lista = DB::table('lista_precios')->insertGetId(['ruc' => self::RUC, 'nombre' => 'P', 'estado' => 1]);
        DB::table('preciosunidadm')->insert(['codarticulo' => $this->art, 'codunidad' => 1, 'lista_precios_id' => $lista, 'preciopublico' => 10]);
        $this->crearSerie(self::RUC, '12', 'T001');
        $this->caja = Caja::activasDe(self::RUC)->first();
        $this->abrir($this->cajera);
    }

    private function abrir($u): void
    {
        $this->actingAs($u)->postJson('/api/caja/abrir', ['caja_id' => $this->caja->id, 'monto_apertura' => 0])->assertCreated();
    }

    private function linea(array $x = []): array
    {
        return [...['cod_articulo' => $this->art, 'cantidad' => 1, 'precio_unitario' => 10, 'precio_editado' => false, 'descuento' => 0], ...$x];
    }

    private function vender(array $linea = [], array $extra = [], $u = null)
    {
        return $this->actingAs($u ?? $this->cajera)->postJson('/api/ventas', [
            'cod_documento' => '12', 'seri_venta' => 'T001', 'almacen_id' => $this->almacen, 'detalles' => [$this->linea($linea)], 'pagos' => [], ...$extra,
        ]);
    }

    public function test_descuento_hasta_el_tope_no_pide_permiso_y_por_encima_pide_pin(): void
    {
        $this->caja->update(['descuento_maximo' => 10]);
        $this->vender(['descuento' => 1])->assertCreated()->assertJsonPath('venta.total_venta', 9)->assertJsonPath('venta.descuento', 1);
        $this->assertDatabaseCount('autorizaciones', 0);

        $this->vender(['descuento' => 3])->assertJsonValidationErrors(['autorizacion'])
            ->assertJsonPath('errors.autorizacion.0', 'Descuento de 30 % en Arroz (tope 10 %)');
        $this->vender(['descuento' => 3], ['pin' => '0000'])->assertJsonValidationErrors(['pin']);
        $this->assertDatabaseCount('ventas', 1);
        $this->vender(['descuento' => 3], ['pin' => '4821'])->assertCreated();
        $this->assertDatabaseHas('autorizaciones', ['tipo' => 'descuento', 'solicitado_por' => $this->cajera->id, 'autorizado_por' => $this->admin->id, 'referencia' => 'T001-2']);
        $this->assertDatabaseHas('ventas', ['NUME_VENTA' => '2', 'TDES_VENTA' => 3, 'TOTAL_VENTA' => 7]);
        $this->assertDatabaseHas('ventaformapago', ['NUME_VENTAS' => '2', 'TMONT_FORMAP' => 7]);
    }

    public function test_sin_tope_configurado_todo_descuento_pide_permiso_tambien_el_global(): void
    {
        $this->vender(['descuento' => 0.01])->assertJsonValidationErrors(['autorizacion']);
        $this->vender([], ['descuento_global' => 2])->assertJsonValidationErrors(['autorizacion']);
        $this->vender([], ['descuento_global' => 11])->assertJsonValidationErrors(['descuento_global']);
        $this->vender([], ['descuento_global' => 10, 'pin' => '4821'])->assertCreated()->assertJsonPath('venta.total_venta', 0); // regalo
    }

    public function test_el_pin_se_bloquea_tras_cinco_intentos(): void
    {
        for ($i = 0; $i < 5; $i++) {
            $this->vender(['descuento' => 3], ['pin' => '9999'])->assertJsonPath('errors.pin.0', 'PIN incorrecto.');
        }
        $this->vender(['descuento' => 3], ['pin' => '4821'])->assertJsonPath('errors.pin.0', fn ($m) => str_contains($m, 'Demasiados'));
    }

    public function test_cambiar_el_precio_pide_permiso_y_un_precio_viejo_se_avisa(): void
    {
        $this->vender(['precio_unitario' => 8])->assertJsonValidationErrors(['detalles.0.precio_unitario']); // catálogo desactualizado
        $this->vender(['precio_unitario' => 8, 'precio_editado' => true])->assertJsonValidationErrors(['autorizacion']);
        $this->caja->update(['permite_cambiar_precio' => true]);
        $this->vender(['precio_unitario' => 8, 'precio_editado' => true])->assertCreated();
        $this->assertDatabaseHas('ventasdetalle', ['PUNI_VENTASD' => 8, 'PRECIO_LISTA' => 10]);
    }

    public function test_quien_administra_no_necesita_pin_pero_queda_registrado(): void
    {
        $this->actingAs($this->cajera)->postJson('/api/caja/cerrar', ['efectivo_contado' => 0])->assertOk();
        $this->abrir($this->admin);
        $this->vender(['descuento' => 5], [], $this->admin)->assertCreated();
        $this->assertDatabaseHas('autorizaciones', ['solicitado_por' => $this->admin->id, 'autorizado_por' => $this->admin->id]);
    }

    public function test_una_promocion_se_aplica_sola_y_si_cambio_se_avisa(): void
    {
        DB::table('promociones')->insert(['ruc' => self::RUC, 'nombre' => '3x2', 'tipo' => 'lleva_paga', 'lleva' => 3, 'paga' => 2, 'alcance' => 'todo', 'inicia' => today()->toDateString(), 'activa' => true]);
        $this->actingAs($this->cajera)->getJson('/api/ventas/configuracion')->assertJsonPath('promociones.0.nombre', '3x2');
        $this->vender(['cantidad' => 3], ['total_esperado' => 30])->assertJsonValidationErrors(['total']);
        $this->vender(['cantidad' => 3], ['total_esperado' => 20])->assertCreated();
        $this->assertDatabaseHas('ventasdetalle', ['PROMOCION' => '3x2', 'TDESC_VENTASD' => 10, 'TIMP_VENTASD' => 20]);
        $this->assertDatabaseCount('autorizaciones', 0);
    }

    public function test_credito_exige_cliente_y_respeta_su_limite(): void
    {
        $pago = ['pagos' => [['forma_pago_id' => 6, 'monto' => 10]]];
        $cliente = ['cliente_documento' => '45678912', 'cliente_nombre' => 'Juan Pérez'];
        $this->vender([], $pago)->assertJsonValidationErrors(['cliente_documento']);
        $this->vender([], $pago + $cliente)->assertJsonValidationErrors(['autorizacion']); // sin crédito aprobado

        DB::table('clientes')->insert(['ruc_empresa' => self::RUC, 'tipo_documento' => 'DNI', 'numero_documento' => '45678912', 'razon_social' => 'JUAN PÉREZ', 'limite_credito' => 15]);
        $this->vender([], $pago + $cliente)->assertCreated()->assertJsonPath('venta.credito', 10);
        $this->assertDatabaseHas('cuentas_cobrar', ['saldo' => 10, 'estado' => 'pendiente', 'vence' => today()->addDays(30)->toDateString()]);
        $this->vender([], $pago + $cliente)->assertJsonPath('errors.autorizacion.0', fn ($m) => str_contains($m, 'ya debe S/ 10.00'));
        $this->assertEquals(15, Cliente::first()->limite_credito); // vender no toca el límite
    }

    public function test_una_venta_en_espera_se_cobra_una_sola_vez(): void
    {
        $id = $this->guardar('espera')->assertCreated()->json('guardada.id');
        $this->actingAs($this->cajera)->getJson('/api/ventas-guardadas?tipo=espera')->assertJsonCount(1);
        $this->vender([], ['venta_guardada_id' => $id])->assertCreated();
        $this->vender([], ['venta_guardada_id' => $id])->assertJsonValidationErrors(['venta_guardada_id']);
        $this->actingAs($this->cajera)->getJson('/api/ventas-guardadas?tipo=espera')->assertJsonCount(0);
        $this->assertDatabaseHas('ventas_guardadas', ['id' => $id, 'estado' => 'usada', 'venta' => 'T001-1']);
    }

    public function test_la_cotizacion_se_autoriza_al_hacerla_y_despues_se_respeta(): void
    {
        $rebajada = ['precio_unitario' => 7, 'precio_editado' => true];
        $this->guardar('cotizacion', $rebajada)->assertJsonValidationErrors(['autorizacion']);
        $g = $this->guardar('cotizacion', $rebajada, ['pin' => '4821'])->assertCreated()->json('guardada');
        $this->assertSame(1, $g['numero']);
        $this->actingAs($this->cajera)->get("/cotizaciones/{$g['id']}/imprimir")->assertOk()->assertSee('000001')->assertSee('7.00');

        $this->vender([...$rebajada, 'precio_unitario' => 6], ['venta_guardada_id' => $g['id']])->assertJsonValidationErrors(['autorizacion']);
        $this->travel(8)->days();
        $this->vender($rebajada, ['venta_guardada_id' => $g['id']])->assertJsonValidationErrors(['autorizacion']); // venció
        $this->travelBack();
        $this->vender($rebajada, ['venta_guardada_id' => $g['id']])->assertCreated()->assertJsonPath('venta.total_venta', 7);
    }

    public function test_la_promocion_queda_fija_en_la_cotizacion_aunque_termine(): void
    {
        DB::table('promociones')->insert(['ruc' => self::RUC, 'nombre' => '20 %', 'tipo' => 'porcentaje', 'valor' => 20, 'alcance' => 'todo', 'inicia' => today()->toDateString(), 'activa' => true]);
        $id = $this->guardar('cotizacion')->assertCreated()->assertJsonPath('guardada.total', 8)->json('guardada.id');
        DB::table('promociones')->delete();
        $l = $this->actingAs($this->cajera)->getJson("/api/ventas-guardadas/{$id}")->json('contenido.lineas.0');
        $this->vender(['descuento' => $l['descuento']], ['venta_guardada_id' => $id, 'total_esperado' => 8])->assertCreated();
    }

    public function test_una_cotizacion_aprobada_no_sirve_para_mas_cantidad_ni_para_otro_cliente(): void
    {
        $rebajada = ['precio_unitario' => 7, 'precio_editado' => true];
        $juan = ['cliente' => ['cliente_documento' => '45678912', 'cliente_nombre' => 'JUAN']];
        $cuerpo = ['tipo' => 'cotizacion', 'total' => 7, 'contenido' => ['tipo' => '12', 'descuento_global' => 0, 'lineas' => [$this->linea($rebajada)], ...$juan]];
        $id = $this->actingAs($this->cajera)->postJson('/api/ventas-guardadas', $cuerpo + ['pin' => '4821'])->assertCreated()->json('guardada.id');
        $a = ['venta_guardada_id' => $id, 'cliente_documento' => '45678912', 'cliente_nombre' => 'JUAN'];

        $this->vender([...$rebajada, 'cantidad' => 60], $a)->assertJsonValidationErrors(['autorizacion']);
        $this->vender($rebajada, ['detalles' => [$this->linea($rebajada), $this->linea($rebajada)]] + $a)->assertJsonValidationErrors(['autorizacion']);
        $this->vender($rebajada, ['cliente_documento' => '45678913', 'cliente_nombre' => 'OTRO'] + $a)->assertJsonValidationErrors(['autorizacion']);

        // Tampoco se amplía sola: más cantidad o más plazo se vuelven a aprobar.
        $cuerpo['contenido']['lineas'][0]['cantidad'] = 60;
        $this->actingAs($this->cajera)->putJson("/api/ventas-guardadas/{$id}", $cuerpo)->assertJsonValidationErrors(['autorizacion']);
        $this->guardar('cotizacion', [], ['vence' => today()->addDays(60)->toDateString()])->assertJsonValidationErrors(['autorizacion']);
        $this->vender($rebajada, $a)->assertCreated();
    }

    public function test_quien_vende_no_cambia_los_precios_ni_lo_que_los_decide(): void
    {
        $lista = DB::table('lista_precios')->value('id');
        $this->actingAs($this->cajera)->putJson("/api/listaprecios/detalle/{$lista}", [['cod_articulo' => $this->art, 'cod_unidad' => 1, 'precio' => 1]])->assertForbidden();
        $this->actingAs($this->cajera)->postJson('/api/listaprecios', ['nombre' => 'X', 'detalle' => [['cod_articulo' => $this->art, 'precio' => 1]]])->assertForbidden();
        $this->actingAs($this->cajera)->putJson("/api/listaprecios/desactivar/{$lista}")->assertForbidden();

        DB::table('familia')->insert(['ruc' => self::RUC, 'codfamilia' => '002', 'familia' => 'Ofertas', 'estado' => 1]);
        $this->actingAs($this->cajera)->putJson("/api/articulos-manage/{$this->art}", ['nombrearticulo' => 'Arroz', 'codfamilia' => '002'])->assertForbidden();
        $this->actingAs($this->cajera)->putJson("/api/articulos-manage/{$this->art}", ['nombrearticulo' => 'Arroz extra'])->assertOk();
    }

    public function test_el_credito_de_un_cliente_no_se_pasa_a_otra_persona(): void
    {
        $id = DB::table('clientes')->insertGetId(['ruc_empresa' => self::RUC, 'tipo_documento' => 'DNI', 'numero_documento' => '45678912', 'razon_social' => 'JUAN', 'limite_credito' => 100]);
        $this->actingAs($this->cajera)->putJson("/api/clientes/{$id}", ['numero_documento' => '47000111', 'razon_social' => 'AMIGO'])->assertJsonValidationErrors(['numero_documento']);
        $this->actingAs($this->cajera)->putJson("/api/clientes/{$id}", ['numero_documento' => '45678912', 'razon_social' => 'JUAN', 'telefono' => '987654321'])->assertOk();
        $this->vender([], ['cliente_documento' => '45678912', 'cliente_nombre' => 'Otro nombre', 'pagos' => [['forma_pago_id' => 6, 'monto' => 10]]])->assertCreated();
        $this->assertSame('JUAN', DB::table('clientes')->value('razon_social'));
    }

    public function test_la_misma_clave_con_otro_contenido_no_se_da_por_registrada(): void
    {
        $otro = $this->crearArticulo(self::RUC);
        $this->ponerStock(self::RUC, $this->almacen, $otro, 5);
        $this->vender([], ['clave' => 'k'])->assertCreated();
        $this->vender(['cod_articulo' => $otro], ['clave' => 'k'])->assertJsonValidationErrors(['clave']);
        $this->vender([], ['clave' => 'k', 'pagos' => [['forma_pago_id' => 3, 'monto' => 10]]])->assertJsonValidationErrors(['clave']);
        $this->vender([], ['clave' => 'k'])->assertOk();
    }

    public function test_no_hay_ventas_de_migajas_ni_descuentos_escondidos_en_el_redondeo(): void
    {
        $this->caja->update(['descuento_maximo' => 10]);
        $this->vender(['cantidad' => 0.00004])->assertJsonValidationErrors(['detalles.0.cantidad']);
        $this->vender(['cantidad' => 0.0004])->assertJsonValidationErrors(['detalles.0.cantidad']);
        $this->vender([], ['detalles' => array_fill(0, 20, $this->linea(['cantidad' => 0.001, 'descuento' => 0.01]))])->assertJsonValidationErrors(['autorizacion']);
        $this->vender(['cantidad' => 3], ['descuento_global' => 3])->assertCreated(); // justo el tope
    }

    public function test_los_pin_fallidos_quedan_a_la_vista_y_se_agotan_en_el_dia(): void
    {
        $this->vender(['descuento' => 3], ['pin' => '9999']);
        $this->actingAs($this->admin)->getJson('/api/autorizaciones?tipo=pin_fallido')->assertJsonPath('total', 1)->assertJsonPath('autorizaciones.0.solicita', 'Ana');
        for ($i = 0; $i < 25; $i++) {
            $this->travel(3)->minutes();
            $this->vender(['descuento' => 3], ['pin' => '9999']);
        }
        $this->travel(3)->minutes();
        $this->vender(['descuento' => 3], ['pin' => '4821'])->assertJsonPath('errors.pin.0', fn ($m) => str_contains($m, 'hoy'));
        $this->assertSame(20, DB::table('autorizaciones')->where('tipo', 'pin_fallido')->count());
    }

    public function test_no_se_ven_las_guardadas_de_otra_empresa(): void
    {
        $id = $this->guardar('espera')->json('guardada.id');
        [, $ajeno] = $this->empresaConUsuario('20117332714', 'Otra');
        $this->actingAs($ajeno)->getJson("/api/ventas-guardadas/{$id}")->assertNotFound();
        $this->actingAs($ajeno)->deleteJson("/api/ventas-guardadas/{$id}")->assertNotFound();
    }

    private function guardar(string $tipo, array $linea = [], array $extra = [])
    {
        return $this->actingAs($this->cajera)->postJson('/api/ventas-guardadas', [
            'tipo' => $tipo, 'nombre' => 'Cliente de polo rojo', 'total' => 10,
            'contenido' => ['tipo' => '12', 'cliente' => null, 'descuento_global' => 0, 'lineas' => [$this->linea($linea)]], ...$extra,
        ]);
    }
}
