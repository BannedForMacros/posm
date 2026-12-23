<?php

namespace Tests\Feature\Inventario;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;
use Tests\Concerns\CreaEsquemaCompras;
use Tests\Concerns\CreaEsquemaNegocio;
use Tests\TestCase;

/** Regla de oro: stock = stock inicial + ingresos − salidas, pase lo que pase con las compras. */
class KardexTest extends TestCase
{
    use CreaEsquemaCompras;
    use CreaEsquemaNegocio;
    use RefreshDatabase;

    private const RUC = '20100070970';
    private const OTRO_RUC = '20117332714';

    private $user;
    private int $almacen;
    private int $proveedor;
    private int $arroz;
    private int $aceite;

    protected function setUp(): void
    {
        parent::setUp();
        $this->crearEsquemaNegocio();
        $this->crearEsquemaCompras();
        [, $this->user] = $this->empresaConUsuario(self::RUC);
        $this->almacen = $this->crearAlmacen(self::RUC, 'Central');
        $this->arroz = $this->crearArticulo(self::RUC, ['nombrearticulo' => 'Arroz']);
        $this->aceite = $this->crearArticulo(self::RUC, ['nombrearticulo' => 'Aceite']);
        DB::table('tipo_documento')->insert([['id' => 1, 'descripcion' => 'Factura'], ['id' => 5, 'descripcion' => 'Nota de Crédito']]);
        $this->proveedor = DB::table('proveedores')->insertGetId(['user_ruc' => self::RUC, 'ruc' => '20512345678', 'razon_social' => 'Proveedor SAC']);
        $this->actingAs($this->user);
    }

    private function comprar(array $lineas, array $datos = []): TestResponse
    {
        return $this->postJson('/api/facturacion', array_merge([
            'tipo_documento' => 1, 'num_serie' => 'F001', 'num_documento' => '1', 'cod_proveedor' => $this->proveedor, 'fecha' => '2026-12-01',
            'valor_compra' => 10, 'generar_almacen' => true, 'almacen_id' => $this->almacen, 'detalles' => $this->lineas($lineas),
        ], $datos));
    }

    private function editar(int $id, array $lineas, array $datos = []): TestResponse
    {
        return $this->putJson("/api/facturacion/{$id}", ['fecha' => '2026-12-01', 'valor_compra' => 10, 'detalles' => $this->lineas($lineas), ...$datos]);
    }

    private function lineas(array $lineas): array
    {
        return array_map(fn ($l) => ['cod_articulo' => $l[0], 'cantidad' => $l[1], 'precio_unitario' => $l[2] ?? 5], $lineas);
    }

    private function vender(int $articulo, float $cantidad): void
    {
        DB::table('inventario')->where('cod_articulo', $articulo)->decrement('stock', $cantidad);
        $doc = DB::table('warehouse_document')->insertGetId(['ruc' => self::RUC, 'almacen_id' => $this->almacen, 'operacion_id' => 2, 'tipo_movimiento' => 'SALIDA', 'fecha' => now(), 'estado' => 1]);
        DB::table('warehouse_document_detail')->insert(['warehouse_document_id' => $doc, 'cod_articulo' => $articulo, 'cantidad' => $cantidad, 'precio_unitario' => 8, 'estado' => 1]);
    }

    private function kardex(int $articulo, string $extra = ''): array
    {
        return $this->getJson("/api/kardex?almacen_id={$this->almacen}&cod_articulo={$articulo}{$extra}")->assertOk()->json();
    }

    /** El stock y la suma del kardex tienen que decir lo mismo. */
    private function assertStock(float $esperado, int $articulo): void
    {
        $k = $this->kardex($articulo);
        $this->assertEquals($esperado, $k['stock'], 'stock');
        $this->assertTrue($k['cuadra'], "El kardex suma {$k['calculado']} y el stock dice {$k['stock']}");
        if ($k['movimientos']) {
            $this->assertEquals($esperado, $k['movimientos'][0]['saldo'], 'saldo del último movimiento');
        }
    }

    public function test_registrar_una_compra_suma_stock_y_deja_su_movimiento(): void
    {
        $this->comprar([[$this->arroz, 10], [$this->arroz, 2.5], [$this->aceite, 3]])->assertOk();

        $this->assertStock(12.5, $this->arroz);
        $this->assertStock(3, $this->aceite);
        $this->assertSame('Factura F001-1', $this->kardex($this->aceite)['movimientos'][0]['referencia']);
    }

    public function test_editar_registra_solo_la_diferencia(): void
    {
        $id = $this->comprar([[$this->arroz, 10], [$this->aceite, 3]])->json('id');
        $this->vender($this->arroz, 4);

        $this->editar($id, [[$this->arroz, 7], [$this->aceite, 5]])->assertOk();

        $this->assertStock(3, $this->arroz);   // 7 − 4
        $this->assertStock(5, $this->aceite);
        $saldos = array_column($this->kardex($this->arroz)['movimientos'], 'saldo');
        $this->assertEquals([3, 6, 10], $saldos); // la historia anterior no cambia
        $this->assertSame('Corrección de compra', $this->kardex($this->arroz)['movimientos'][0]['operacion']);
    }

    public function test_editar_quitando_y_agregando_articulos(): void
    {
        $id = $this->comprar([[$this->arroz, 10]])->json('id');

        $this->editar($id, [[$this->aceite, 6]])->assertOk();
        $this->assertStock(0, $this->arroz);
        $this->assertStock(6, $this->aceite);

        $this->editar($id, [[$this->arroz, 1], [$this->aceite, 6]])->assertOk();
        $this->assertStock(1, $this->arroz);
        $this->assertStock(6, $this->aceite);
    }

    public function test_guardar_sin_cambiar_cantidades_no_mueve_nada_pero_corrige_el_costo(): void
    {
        $id = $this->comprar([[$this->arroz, 10, 5]])->json('id');

        $this->editar($id, [[$this->arroz, 10, 6.5]])->assertOk();

        $k = $this->kardex($this->arroz);
        $this->assertCount(1, $k['movimientos']);
        $this->assertEquals(6.5, $k['movimientos'][0]['precio']);
        $this->assertStock(10, $this->arroz);
    }

    public function test_eliminar_descuenta_el_stock_y_no_se_puede_eliminar_dos_veces(): void
    {
        $id = $this->comprar([[$this->arroz, 10]])->json('id');

        $this->deleteJson("/api/facturacion/{$id}")->assertOk();
        $this->assertStock(0, $this->arroz);
        $this->deleteJson("/api/facturacion/{$id}")->assertNotFound();
        $this->editar($id, [[$this->arroz, 3]])->assertNotFound();

        $this->assertStock(0, $this->arroz);
        $this->assertSame('Compra eliminada', $this->kardex($this->arroz)['movimientos'][0]['operacion']);
    }

    public function test_una_compra_eliminada_se_puede_registrar_de_nuevo(): void
    {
        $id = $this->comprar([[$this->arroz, 10]])->json('id');
        $this->comprar([[$this->arroz, 1]])->assertUnprocessable(); // la misma, todavía vigente
        $this->deleteJson("/api/facturacion/{$id}")->assertOk();

        $this->comprar([[$this->arroz, 8]])->assertOk();

        $this->assertStock(8, $this->arroz);
    }

    public function test_avisa_antes_de_dejar_el_stock_en_negativo_y_no_cambia_nada(): void
    {
        $id = $this->comprar([[$this->arroz, 10]])->json('id');
        $this->vender($this->arroz, 6);

        $this->deleteJson("/api/facturacion/{$id}")->assertUnprocessable()->assertJsonValidationErrors(['stock_negativo' => 'Arroz quedaría en −6']);
        $this->editar($id, [[$this->arroz, 5]])->assertUnprocessable()->assertJsonValidationErrors('stock_negativo');
        $this->assertStock(4, $this->arroz);
        $this->assertSame(1, (int) DB::table('facturacion')->where('id', $id)->value('estado'));
        $this->assertEquals(10, DB::table('detallefacturacion')->where('facturacion_id', $id)->where('estado', 1)->sum('cantidad'));

        $this->deleteJson("/api/facturacion/{$id}", ['permitir_negativo' => true])->assertOk();
        $this->assertStock(-6, $this->arroz);
    }

    public function test_la_nota_de_credito_del_proveedor_saca_stock(): void
    {
        $this->comprar([[$this->arroz, 10]])->assertOk();
        $nota = $this->comprar([[$this->arroz, 4]], ['tipo_documento' => 5, 'num_serie' => 'FC01'])->assertOk()->json('id');
        $this->assertStock(6, $this->arroz);
        $this->assertSame('Devolución a proveedor', $this->kardex($this->arroz)['movimientos'][0]['operacion']);

        $this->editar($nota, [[$this->arroz, 1]])->assertOk();
        $this->assertStock(9, $this->arroz);
        $this->deleteJson("/api/facturacion/{$nota}")->assertOk();
        $this->assertStock(10, $this->arroz);
    }

    public function test_una_compra_sin_almacen_no_mueve_stock_ni_al_editarla(): void
    {
        $id = $this->comprar([[$this->arroz, 10]], ['generar_almacen' => false, 'almacen_id' => null])->assertOk()->json('id');
        $this->editar($id, [[$this->arroz, 20]])->assertOk();
        $this->deleteJson("/api/facturacion/{$id}")->assertOk();

        $this->assertSame(0, DB::table('warehouse_document')->count());
        $this->assertSame(0, DB::table('inventario')->count());
    }

    public function test_cambiar_una_linea_suelta_tambien_corrige_el_stock(): void
    {
        $id = $this->comprar([[$this->arroz, 10]])->json('id');
        $linea = DB::table('detallefacturacion')->where('facturacion_id', $id)->value('id');

        $this->putJson("/api/detalle-facturacion/{$linea}", ['cantidad' => 12, 'precio_unitario' => 5])->assertOk();
        $this->assertStock(12, $this->arroz);
        $nueva = $this->postJson('/api/detalle-facturacion', ['facturacion_id' => $id, 'cod_articulo' => $this->aceite, 'cantidad' => 2, 'precio_unitario' => 9])->assertOk()->json('id');
        $this->assertStock(2, $this->aceite);
        $this->deleteJson("/api/detalle-facturacion/{$nueva}")->assertOk();
        $this->assertStock(0, $this->aceite);
    }

    public function test_las_cantidades_por_peso_no_se_redondean(): void
    {
        $id = $this->comprar([[$this->arroz, 0.125]])->assertOk()->json('id');
        $this->editar($id, [[$this->arroz, 0.375]])->assertOk();
        $this->assertStock(0.375, $this->arroz);
        $this->deleteJson("/api/facturacion/{$id}")->assertOk();
        $this->assertStock(0, $this->arroz);
    }

    public function test_el_stock_inicial_se_cuenta_una_sola_vez(): void
    {
        $datos = ['almacen_id' => $this->almacen, 'cod_articulo' => $this->arroz, 'stock_inicial' => 20];
        $this->postJson('/api/inventario-inicial/registrar-stock', $datos)->assertOk();
        $this->postJson('/api/inventario-inicial/registrar-stock', $datos)->assertUnprocessable();
        DB::table('inventario_inicial')->update(['activo' => 0]);
        $this->postJson('/api/inventario-inicial/registrar-stock', $datos)->assertUnprocessable(); // antes sumaba otra vez

        $this->comprar([[$this->arroz, 5]])->assertOk();
        $this->assertStock(25, $this->arroz);
        $this->assertEquals(20, $this->kardex($this->arroz)['stock_inicial']);
    }

    public function test_el_kardex_por_fechas_arranca_del_saldo_anterior(): void
    {
        $this->travelTo('2026-11-10 09:00:00');
        $this->comprar([[$this->arroz, 10]])->assertOk();
        $this->travelTo('2026-12-05 09:00:00');
        $this->vender($this->arroz, 3);
        $this->travelTo('2026-12-20 09:00:00');
        $this->comprar([[$this->arroz, 4]], ['num_documento' => '2'])->assertOk();

        $k = $this->kardex($this->arroz, '&desde=2026-12-01&hasta=2026-12-10');
        $this->assertEquals([10, 0, 3, 7, 11], [$k['saldo_anterior'], $k['entro'], $k['salio'], $k['saldo_final'], $k['stock']]);
        $this->assertSame([7], array_map('intval', array_column($k['movimientos'], 'saldo')));
    }

    public function test_no_se_mezclan_empresas(): void
    {
        $id = $this->comprar([[$this->arroz, 10]])->json('id');
        $ajeno = $this->crearArticulo(self::OTRO_RUC);
        $this->comprar([[$ajeno, 1]], ['num_documento' => '9'])->assertUnprocessable();
        $this->postJson('/api/inventario-inicial/registrar-stock', ['almacen_id' => $this->crearAlmacen(self::OTRO_RUC), 'cod_articulo' => $this->arroz, 'stock_inicial' => 1])->assertUnprocessable();

        [, $otro] = $this->empresaConUsuario(self::OTRO_RUC, 'Otra');
        $this->actingAs($otro);
        $this->deleteJson("/api/facturacion/{$id}")->assertNotFound();
        $this->assertSame([], $this->kardex($this->arroz)['movimientos']);
        $this->actingAs($this->user);
        $this->assertStock(10, $this->arroz);
    }
}
