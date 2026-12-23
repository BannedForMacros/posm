<?php

namespace Tests\Feature\Ventas;

use App\Models\Caja;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Tests\Concerns\CreaEsquemaNegocio;
use Tests\TestCase;

class ReversoVentaTest extends TestCase
{
    use CreaEsquemaNegocio;
    use RefreshDatabase;

    private const RUC = '20100070970';
    private const OTRO_RUC = '20117332714';
    private const PIN = '4321';

    private $empresa;
    private User $admin;
    private User $cajera;
    private int $almacen;
    private int $a;
    private int $b;
    private Caja $caja;

    protected function setUp(): void
    {
        parent::setUp();
        $this->crearEsquemaNegocio();
        [$this->empresa, $this->admin] = $this->empresaConUsuario(self::RUC);
        DB::table('empresa_user')->where('user_id', $this->admin->id)->update(['pin' => Hash::make(self::PIN)]);
        $this->cajera = User::factory()->create(['ruc' => null, 'name' => 'Ana']);
        $this->empresa->users()->attach($this->cajera->id, ['rol' => 'operador', 'activo' => true]);
        $this->almacen = $this->crearAlmacen(self::RUC);
        $this->a = $this->crearArticulo(self::RUC, ['nombrearticulo' => 'Cuaderno']);
        $this->b = $this->crearArticulo(self::RUC, ['nombrearticulo' => 'Lapicero']);
        $this->ponerStock(self::RUC, $this->almacen, $this->a, 100);
        $this->ponerStock(self::RUC, $this->almacen, $this->b, 100);
        $this->crearSerie(self::RUC, '12', 'T001');
        $this->caja = Caja::activasDe(self::RUC)->first();
        $this->caja->forceFill(['descuento_maximo' => 100, 'permite_cambiar_precio' => true])->save();
    }

    private function abrir(User $u, float $monto = 0, ?Caja $caja = null): int
    {
        return $this->actingAs($u)->postJson('/api/caja/abrir', ['caja_id' => ($caja ?? $this->caja)->id, 'monto_apertura' => $monto])->assertCreated()->json('turno.id');
    }

    private function cerrar(User $u): void
    {
        $this->actingAs($u)->postJson('/api/caja/cerrar', ['efectivo_contado' => 0, 'observacion' => 'prueba'])->assertOk();
    }

    /** Vende y devuelve el número. $lineas: [[artículo, cantidad, precio], …]; $pagos: [forma => monto] */
    private function vender(User $u, array $lineas, array $pagos, array $extra = []): string
    {
        return (string) $this->actingAs($u)->postJson('/api/ventas', [
            'cod_documento' => '12', 'seri_venta' => 'T001', 'almacen_id' => $this->almacen,
            'detalles' => array_map(fn ($l) => ['cod_articulo' => $l[0], 'cantidad' => $l[1], 'precio_unitario' => $l[2], 'precio_editado' => true], $lineas),
            'pagos' => collect($pagos)->map(fn ($m, $f) => ['forma_pago_id' => $f, 'monto' => $m])->values()->all(), ...$extra,
        ])->assertCreated()->json('venta.nume_venta');
    }

    private function venderCredito(User $u, float $total, array $pagos): string
    {
        DB::table('clientes')->updateOrInsert(['ruc_empresa' => self::RUC, 'numero_documento' => '45678912'],
            ['tipo_documento' => 'DNI', 'razon_social' => 'LUIS PAZ', 'fuente' => 'manual', 'limite_credito' => 5000, 'created_at' => now(), 'updated_at' => now()]);

        return $this->vender($u, [[$this->a, 1, $total]], $pagos, ['cliente_documento' => '45678912', 'cliente_nombre' => 'LUIS PAZ']);
    }

    private function anular(User $u, string $numero, array $extra = [])
    {
        return $this->actingAs($u)->postJson('/api/ventas/anular', ['cod_documento' => '12', 'serie' => 'T001', 'numero' => $numero, 'motivo' => 'Se equivocó de producto', ...$extra]);
    }

    private function devolver(User $u, string $numero, array $items, array $extra = [])
    {
        return $this->actingAs($u)->postJson('/api/ventas/devolver', [
            'cod_documento' => '12', 'serie' => 'T001', 'numero' => $numero, 'motivo' => 'Producto fallado', 'forma_pago_id' => 1, 'clave' => uniqid('d'),
            'items' => collect($items)->map(fn ($c, $i) => ['item' => $i, 'cantidad' => $c])->values()->all(), ...$extra,
        ]);
    }

    private function estado(string $numero, ?User $u = null)
    {
        return $this->actingAs($u ?? $this->admin)->getJson("/api/ventas/12/T001/{$numero}/estado");
    }

    private function esperado(User $u): float
    {
        return (float) $this->actingAs($u)->getJson('/api/caja/turno-actual')->json('turno.resumen.efectivo_esperado');
    }

    private function stock(int $articulo): float
    {
        return (float) DB::table('inventario')->where('cod_articulo', $articulo)->value('stock');
    }

    // ------------------------------------------------------------------ Anular

    public function test_anular_en_el_mismo_turno_corrige_caja_y_stock_sin_retiro(): void
    {
        $this->abrir($this->admin, 50);
        $n = $this->vender($this->admin, [[$this->a, 2, 10], [$this->b, 3, 1.5]], [1 => 24.5]);
        $this->assertSame(98.0, $this->stock($this->a));
        $this->assertSame(74.5, $this->esperado($this->admin));

        $this->anular($this->admin, $n)->assertOk()->assertJsonPath('avisos', [])
            ->assertJsonPath('anulada.motivo', 'Se equivocó de producto')->assertJsonPath('anulada.efectivo_devuelto', 24.5);

        $this->assertSame(50.0, $this->esperado($this->admin));
        $this->assertSame([100.0, 100.0], [$this->stock($this->a), $this->stock($this->b)]);
        $this->assertSame(0, DB::table('caja_movimientos')->count());
        $this->assertEquals(0, DB::table('ventas')->value('ESTA_VENTA'));
        $doc = DB::table('warehouse_document')->where('tipo_movimiento', 'INGRESO')->first();
        $this->assertSame('Devolución de venta', DB::table('operacion')->where('id', $doc->operacion_id)->value('descripcion'));
        $this->assertSame(2, DB::table('warehouse_document_detail')->where('warehouse_document_id', $doc->id)->count());
        $this->assertDatabaseHas('autorizaciones', ['tipo' => 'anulacion', 'solicitado_por' => $this->admin->id, 'referencia' => 'T001-'.$n]);
    }

    public function test_anular_pide_pin_a_la_cajera_y_queda_quien_autorizo(): void
    {
        $this->abrir($this->cajera);
        $n = $this->vender($this->cajera, [[$this->a, 1, 10]], [1 => 10]);

        $this->anular($this->cajera, $n)->assertStatus(422)->assertJsonPath('errors.autorizacion.0', "Anular Ticket T001-{$n} por S/ 10.00");
        $this->anular($this->cajera, $n, ['pin' => '0000'])->assertJsonValidationErrors(['pin']);
        $this->assertEquals(1, DB::table('ventas')->value('ESTA_VENTA'));
        $this->anular($this->cajera, $n, ['pin' => self::PIN])->assertOk();
        $this->assertDatabaseHas('ventas_anuladas', ['numero' => $n, 'user_id' => $this->cajera->id, 'autorizado_por' => $this->admin->id]);
        $this->anular($this->cajera, $n, ['motivo' => ' '])->assertJsonValidationErrors(['motivo']);
    }

    public function test_anular_dos_veces_seguidas_no_duplica_y_mas_tarde_avisa(): void
    {
        $this->abrir($this->admin);
        $n = $this->vender($this->admin, [[$this->a, 1, 10]], [1 => 10]);
        $this->anular($this->admin, $n)->assertOk();
        $this->anular($this->admin, $n)->assertOk();
        $this->assertSame(100.0, $this->stock($this->a));
        $this->assertSame(1, DB::table('ventas_anuladas')->count());
        $this->assertSame(1, DB::table('autorizaciones')->where('tipo', 'anulacion')->count());

        $this->travel(5)->minutes();
        $this->anular($this->admin, $n)->assertJsonPath('errors.venta.0', 'Esta venta ya está anulada.');
    }

    public function test_si_el_turno_ya_cerro_solo_el_efectivo_sale_de_la_caja_actual(): void
    {
        $this->abrir($this->cajera);
        $n = $this->vender($this->cajera, [[$this->a, 1, 100]], [1 => 30, 3 => 70]);
        $this->cerrar($this->cajera);

        $this->estado($n)->assertJsonPath('exige_turno', true)->assertJsonPath('tiene_turno', false)->assertJsonPath('efectivo', 30);
        $this->anular($this->admin, $n)->assertJsonValidationErrors(['turno']);
        $this->assertEquals(1, DB::table('ventas')->value('ESTA_VENTA'));

        $turno = $this->abrir($this->admin, 20);
        $this->anular($this->admin, $n)->assertJsonPath('errors.caja.0', fn ($m) => str_contains($m, 'no hay S/ 30.00 en efectivo'));
        $this->assertSame(0, DB::table('ventas_anuladas')->count()); // todo se deshizo
        $this->actingAs($this->admin)->postJson('/api/caja/movimientos', ['tipo' => 'ingreso', 'monto' => 10, 'motivo' => 'Sencillo'])->assertCreated();
        $this->anular($this->admin, $n)->assertOk();

        $this->assertDatabaseHas('caja_movimientos', ['caja_turno_id' => $turno, 'tipo' => 'retiro', 'monto' => 30, 'origen' => 'anulacion', 'referencia' => "T001-{$n}"]);
        $this->assertSame(0.0, $this->esperado($this->admin));
    }

    public function test_una_venta_cerrada_sin_efectivo_se_anula_sin_abrir_caja(): void
    {
        $this->abrir($this->cajera);
        $n = $this->vender($this->cajera, [[$this->a, 1, 70]], [3 => 70]);
        $this->cerrar($this->cajera);
        $this->anular($this->admin, $n)->assertOk();
        $this->assertSame(0, DB::table('caja_movimientos')->count());
    }

    public function test_a_ciegas_la_falta_de_efectivo_no_se_revela(): void
    {
        $this->caja->update(['cierre_ciego' => true]);
        $this->abrir($this->cajera);
        $n1 = $this->vender($this->cajera, [[$this->a, 1, 100]], [1 => 100]);
        $n2 = $this->vender($this->cajera, [[$this->a, 2, 100]], [1 => 200]);
        $this->cerrar($this->cajera);
        $this->abrir($this->cajera, 5);

        $this->anular($this->cajera, $n1, ['pin' => self::PIN])->assertOk();
        $r = $this->devolver($this->cajera, $n2, [1 => 1], ['pin' => self::PIN])->assertCreated();
        $this->assertStringNotContainsString('esperado', $r->getContent());
        $this->assertStringNotContainsString('esperado', $this->estado($n2, $this->cajera)->getContent());
        $this->assertSame(200.0, (float) DB::table('caja_movimientos')->sum('monto'));
    }

    public function test_no_se_anula_lo_devuelto_lo_enviado_a_sunat_ni_el_credito_cobrado(): void
    {
        $this->abrir($this->admin, 500);
        $devuelta = $this->vender($this->admin, [[$this->a, 2, 10]], [1 => 20]);
        $this->devolver($this->admin, $devuelta, [1 => 1])->assertCreated();
        $this->anular($this->admin, $devuelta)->assertJsonPath('errors.venta.0', fn ($m) => str_contains($m, 'ya tiene una devolución'));

        $enviada = $this->vender($this->admin, [[$this->a, 1, 10]], [1 => 10]);
        DB::table('ventas')->where('NUME_VENTA', $enviada)->update(['ESTADOENVIOSUNAT' => 'ACEPTADO']);
        $this->anular($this->admin, $enviada)->assertJsonPath('errors.venta.0', fn ($m) => str_contains($m, 'nota de crédito'));
        $this->devolver($this->admin, $enviada, [1 => 1])->assertJsonValidationErrors(['venta']);

        $credito = $this->venderCredito($this->admin, 100, [6 => 100]);
        $cuenta = DB::table('cuentas_cobrar')->first();
        $cobranza = DB::table('cobranzas')->insertGetId(['ruc' => self::RUC, 'cuenta_id' => $cuenta->id, 'caja_turno_id' => 1, 'user_id' => $this->admin->id, 'forma_pago_id' => 1, 'monto' => 40, 'created_at' => now(), 'updated_at' => now()]);
        $this->anular($this->admin, $credito)->assertJsonPath('errors.venta.0', fn ($m) => str_contains($m, 'ya pagó S/ 40.00'));
        $this->estado($credito)->assertJsonPath('puede_anular', false)->assertJsonPath('pagos_credito', 40);

        DB::table('cobranzas')->where('id', $cobranza)->delete();
        $this->anular($this->admin, $credito)->assertOk()->assertJsonPath('anulada.efectivo_devuelto', 0);
        $this->assertDatabaseHas('cuentas_cobrar', ['id' => $cuenta->id, 'estado' => 'anulada', 'saldo' => 0]);
    }

    public function test_otra_empresa_no_ve_ni_toca_la_venta(): void
    {
        [, $ajeno] = $this->empresaConUsuario(self::OTRO_RUC, 'Otra');
        $this->abrir($this->admin, 50);
        $n = $this->vender($this->admin, [[$this->a, 1, 10]], [1 => 10]);
        $id = $this->devolver($this->admin, $n, [1 => 1])->json('devolucion.id');

        $this->anular($ajeno, $n)->assertNotFound();
        $this->devolver($ajeno, $n, [1 => 1])->assertNotFound();
        $this->estado($n, $ajeno)->assertNotFound();
        $this->actingAs($ajeno)->get("/ventas/12/T001/{$n}/ticket")->assertNotFound();
        $this->actingAs($ajeno)->get("/devoluciones/{$id}/ticket")->assertNotFound();
        $this->assertSame([], $this->actingAs($ajeno)->getJson('/api/ventas/devueltas')->json());
        $this->assertEquals(["12|T001|{$n}" => 10], $this->actingAs($this->admin)->getJson('/api/ventas/devueltas')->json());
    }

    public function test_una_venta_antigua_sin_turno_ni_almacen_se_anula_sin_tocar_stock(): void
    {
        $clave = ['COD_DOCUMENTO' => '03', 'SERI_VENTA' => 'B900', 'NUME_VENTA' => '7', 'RUCEMPRESA' => self::RUC];
        DB::table('ventas')->insert($clave + ['FEMI_VENTA' => '2025-06-02', 'TOTAL_VENTA' => 7, 'ESTA_VENTA' => null]);
        DB::table('ventasdetalle')->insert($clave + ['ID_VENTASD' => 1, 'COD_ARTICULO' => (string) $this->a, 'CANT_VENTASD' => 1, 'PUNI_VENTASD' => 7, 'TIMP_VENTASD' => 7]);
        $datos = ['cod_documento' => '03', 'serie' => 'B900', 'numero' => '7', 'motivo' => 'Prueba antigua'];

        $this->actingAs($this->admin)->postJson('/api/ventas/anular', $datos)->assertJsonValidationErrors(['turno']);
        $this->abrir($this->admin, 10);
        $this->actingAs($this->admin)->postJson('/api/ventas/anular', $datos)->assertOk()->assertJsonCount(1, 'avisos');
        $this->assertSame(100.0, $this->stock($this->a));
        $this->assertSame(3.0, $this->esperado($this->admin));
    }

    // ------------------------------------------------------------------ Devolver

    public function test_devolver_de_a_pocos_suma_exactamente_lo_cobrado(): void
    {
        $this->abrir($this->admin, 0);
        // 3 × 3.33 y 7 × 1.45 con S/ 1.00 de descuento global: importes que no se dividen exacto.
        $n = $this->vender($this->admin, [[$this->a, 3, 3.33], [$this->b, 7, 1.45]], [1 => 19.14], ['descuento_global' => 1]);
        $neto = collect($this->estado($n)->json('lineas'));
        $this->assertSame(19.14, round($neto->sum('importe'), 2));

        $total = 0;
        foreach ([[1 => 1], [1 => 1, 2 => 2], [2 => 4], [1 => 1, 2 => 1]] as $i => $items) {
            $r = $this->devolver($this->admin, $n, $items)->assertCreated()->assertJsonPath('devolucion.numero', $i + 1);
            $total += $r->json('devolucion.total');
        }
        $this->assertSame(19.14, round($total, 2));
        $this->assertSame(0.0, $this->esperado($this->admin));
        $this->assertSame([100.0, 100.0], [$this->stock($this->a), $this->stock($this->b)]);
        $this->estado($n)->assertJsonPath('puede_devolver', false)->assertJsonPath('motivo_no_devolver', 'Ya se devolvió todo lo de esta venta.');
        $this->devolver($this->admin, $n, [1 => 1])->assertJsonValidationErrors(['venta']);
        $this->assertDatabaseHas('caja_movimientos', ['tipo' => 'retiro', 'origen' => 'devolucion', 'referencia' => "T001-{$n}"]);
    }

    public function test_devolver_todo_de_una_vez_es_el_total(): void
    {
        $this->abrir($this->admin, 0);
        $n = $this->vender($this->admin, [[$this->a, 3, 3.33], [$this->b, 7, 1.45]], [1 => 19.14], ['descuento_global' => 1]);
        $this->devolver($this->admin, $n, [1 => 3, 2 => 7])->assertCreated()->assertJsonPath('devolucion.total', 19.14);
    }

    public function test_no_se_devuelve_mas_de_lo_vendido(): void
    {
        $this->abrir($this->admin, 100);
        $n = $this->vender($this->admin, [[$this->a, 3, 5]], [1 => 15]);
        $this->devolver($this->admin, $n, [1 => 2])->assertCreated();
        $this->devolver($this->admin, $n, [1 => 2])->assertJsonPath('errors', ['items.0.cantidad' => ['De Cuaderno solo puedes devolver 1.']]);
        $this->devolver($this->admin, $n, [9 => 1])->assertJsonValidationErrors(['items.0.item']);
        $this->devolver($this->admin, $n, [1 => 0])->assertJsonValidationErrors(['items.0.cantidad']);
        $this->devolver($this->admin, $n, [])->assertJsonValidationErrors(['items']);
        $this->devolver($this->admin, $n, [], ['items' => [['item' => 1, 'cantidad' => 1], ['item' => 1, 'cantidad' => 1]]])->assertStatus(422);
        $this->assertSame(1, DB::table('devoluciones')->count());
    }

    public function test_reintentar_la_devolucion_con_la_misma_clave_no_duplica(): void
    {
        $this->abrir($this->cajera, 100);
        $n = $this->vender($this->cajera, [[$this->a, 3, 5]], [1 => 15]);
        $extra = ['clave' => 'abc', 'pin' => self::PIN];
        $id = $this->devolver($this->cajera, $n, [1 => 1], $extra)->assertCreated()->json('devolucion.id');
        $this->devolver($this->cajera, $n, [1 => 1], ['clave' => 'abc'])->assertOk()->assertJsonPath('devolucion.id', $id);
        $this->devolver($this->cajera, $n, [1 => 2], ['clave' => 'abc'])->assertJsonValidationErrors(['clave']);
        $this->assertSame(98.0, $this->stock($this->a));
        $this->assertSame(1, DB::table('caja_movimientos')->count());
    }

    public function test_devolver_por_yape_no_toca_el_efectivo_pero_exige_turno(): void
    {
        $this->abrir($this->admin);
        $n = $this->vender($this->admin, [[$this->a, 2, 5]], [3 => 10]);
        $this->devolver($this->admin, $n, [1 => 1], ['forma_pago_id' => 3])->assertCreated()->assertJsonPath('devolucion.forma_pago', 'Yape');
        $this->devolver($this->admin, $n, [1 => 1], ['forma_pago_id' => 6])->assertJsonValidationErrors(['forma_pago_id']);
        $this->assertSame(0, DB::table('caja_movimientos')->count());
        $this->cerrar($this->admin);
        $this->devolver($this->admin, $n, [1 => 1], ['forma_pago_id' => 3])->assertJsonValidationErrors(['turno']);
    }

    public function test_la_devolucion_baja_primero_la_deuda(): void
    {
        $this->abrir($this->admin, 0);
        $n = $this->venderCredito($this->admin, 100, [1 => 20, 6 => 80]);
        $cuenta = DB::table('cuentas_cobrar')->first();
        DB::table('ventasdetalle')->update(['CANT_VENTASD' => 4, 'PUNI_VENTASD' => 25]);

        // Tres de cuatro: 75 baja la deuda de 80 a 5; no sale dinero ni hace falta forma de pago.
        $this->devolver($this->admin, $n, [1 => 3], ['forma_pago_id' => null])->assertCreated()
            ->assertJsonPath('devolucion.aplicado_credito', 75)->assertJsonPath('devolucion.reembolso', 0)->assertJsonPath('devolucion.forma_pago', null);
        $this->assertDatabaseHas('cuentas_cobrar', ['id' => $cuenta->id, 'saldo' => 5, 'estado' => 'pendiente']);

        // La última: 5 de deuda y 20 en efectivo.
        $this->devolver($this->admin, $n, [1 => 1], ['forma_pago_id' => null])->assertJsonValidationErrors(['forma_pago_id']);
        $this->devolver($this->admin, $n, [1 => 1])->assertCreated()->assertJsonPath('devolucion.aplicado_credito', 5)->assertJsonPath('devolucion.reembolso', 20);
        $this->assertDatabaseHas('cuentas_cobrar', ['id' => $cuenta->id, 'saldo' => 0, 'estado' => 'anulada']);
        $this->assertSame(0.0, $this->esperado($this->admin));
    }

    public function test_lineas_que_no_suman_el_total_se_ajustan_a_lo_cobrado(): void
    {
        $this->abrir($this->admin, 100);
        $n = $this->vender($this->admin, [[$this->a, 1, 10], [$this->b, 1, 5]], [1 => 15]);
        DB::table('ventas')->where('NUME_VENTA', $n)->update(['TOTAL_VENTA' => 14]); // descuento que el detalle no refleja
        $this->devolver($this->admin, $n, [1 => 1, 2 => 1])->assertCreated()->assertJsonPath('devolucion.total', 14);
    }
}
