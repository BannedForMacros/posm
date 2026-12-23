<?php

namespace Tests\Feature\Ventas;

use App\Models\Caja;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\Concerns\CreaEsquemaNegocio;
use Tests\TestCase;

class TicketTest extends TestCase
{
    use CreaEsquemaNegocio;
    use RefreshDatabase;

    private const RUC = '20100070970';

    private User $admin;
    private int $almacen;
    private int $articulo;
    private Caja $caja;

    protected function setUp(): void
    {
        parent::setUp();
        $this->crearEsquemaNegocio();
        [, $this->admin] = $this->empresaConUsuario(self::RUC, 'Bazar Central');
        $this->almacen = $this->crearAlmacen(self::RUC);
        DB::table('sucursal')->update(['direccion' => 'Av. Larco 123']);
        $this->articulo = $this->crearArticulo(self::RUC, ['nombrearticulo' => 'Mochila escolar']);
        $this->ponerStock(self::RUC, $this->almacen, $this->articulo, 100);
        $this->crearSerie(self::RUC, '03', 'B001');
        $this->crearSerie(self::RUC, '12', 'T001');
        $this->caja = Caja::activasDe(self::RUC)->first();
        $this->actingAs($this->admin)->postJson('/api/caja/abrir', ['caja_id' => $this->caja->id, 'monto_apertura' => 100])->assertCreated();
    }

    private function vender(array $extra = []): string
    {
        return (string) $this->actingAs($this->admin)->postJson('/api/ventas', [
            'cod_documento' => '03', 'seri_venta' => 'B001', 'almacen_id' => $this->almacen,
            'detalles' => [['cod_articulo' => $this->articulo, 'cantidad' => 2, 'precio_unitario' => 60, 'precio_editado' => true, 'descuento' => 20]],
            'pagos' => [['forma_pago_id' => 1, 'monto' => 200]], ...$extra,
        ])->assertCreated()->json('venta.nume_venta');
    }

    private function ticket(string $n, string $query = '', string $cod = '03', string $serie = 'B001')
    {
        return $this->actingAs($this->admin)->get("/ventas/{$cod}/{$serie}/{$n}/ticket{$query}")->assertOk();
    }

    public function test_el_ticket_muestra_la_venta_con_descuento_vuelto_y_letras(): void
    {
        $n = $this->vender();
        $this->ticket($n)
            ->assertSeeInOrder(['Bazar Central', 'RUC '.self::RUC, 'Av. Larco 123', 'BOLETA DE VENTA', "B001-{$n}", 'Caja principal', 'CLIENTES VARIOS',
                'Mochila escolar', '2 x 60.00', '120.00', 'Descuento', '-20.00', 'Op. gravada', '84.75', 'IGV', '15.25', 'TOTAL', '100.00',
                'SON: CIEN CON 00/100 SOLES', 'Efectivo', '200.00', 'Vuelto', '100.00', 'Comprobante interno, pendiente de envío a SUNAT'])
            ->assertDontSee('REIMPRESIÓN')->assertDontSee('ANULADA')->assertDontSee('electrónic')->assertDontSee('onload', false);
    }

    public function test_ancho_impresion_automatica_y_copia(): void
    {
        $n = $this->vender();
        $this->ticket($n)->assertSee('width: 72mm', false);
        $this->ticket($n, '?ancho=58&auto=1&copia=1')->assertSee('width: 48mm', false)->assertSee('onload="window.print()"', false)->assertSee('REIMPRESIÓN');
        $this->caja->forceFill(['ancho_ticket' => 58])->save();
        $this->ticket($n)->assertSee('width: 48mm', false); // sin pedirlo, el de la caja
        $this->ticket($n, '?ancho=80')->assertSee('width: 72mm', false);
    }

    public function test_un_ticket_interno_no_habla_de_sunat(): void
    {
        $n = $this->vender(['cod_documento' => '12', 'seri_venta' => 'T001']);
        $this->ticket($n, '', '12', 'T001')->assertSee('TICKET DE VENTA')->assertDontSee('SUNAT');
    }

    public function test_la_venta_anulada_y_la_devolucion_se_reflejan(): void
    {
        $n = $this->vender();
        $this->actingAs($this->admin)->postJson('/api/ventas/anular', ['cod_documento' => '03', 'serie' => 'B001', 'numero' => $n, 'motivo' => 'Cliente desistió'])->assertOk();
        $this->ticket($n)->assertSee('ANULADA')->assertSee('Cliente desistió')->assertDontSee('pendiente de envío');

        $n = $this->vender();
        $id = $this->actingAs($this->admin)->postJson('/api/ventas/devolver', ['cod_documento' => '03', 'serie' => 'B001', 'numero' => $n, 'motivo' => 'Cierre roto',
            'forma_pago_id' => 1, 'clave' => 'x1', 'items' => [['item' => 1, 'cantidad' => 1]]])->assertCreated()->json('devolucion.id');
        $this->ticket($n)->assertSee('Devolución 1 del')->assertSee('-50.00');
        $this->actingAs($this->admin)->get("/devoluciones/{$id}/ticket?ancho=58")->assertOk()
            ->assertSeeInOrder(['DEVOLUCIÓN 1', "Boleta B001-{$n}", 'Mochila escolar', 'Cantidad 1', '50.00', 'CINCUENTA CON 00/100 SOLES', 'Devuelto en efectivo', 'Cierre roto', 'Firma del cliente', 'No es una nota de crédito']);
    }

    public function test_una_venta_antigua_con_datos_vacios_se_imprime(): void
    {
        $clave = ['COD_DOCUMENTO' => '03', 'SERI_VENTA' => 'B900', 'NUME_VENTA' => '7', 'RUCEMPRESA' => self::RUC];
        DB::table('ventas')->insert($clave + ['TOTAL_VENTA' => 7]);
        $this->ticket('7', '', '03', 'B900')->assertSee('Sin detalle de productos')->assertSee('SIETE CON 00/100 SOLES');
        DB::table('ventasdetalle')->insert($clave + ['ID_VENTASD' => 1, 'COD_ARTICULO' => '7750182006088', 'CANT_VENTASD' => 1, 'PUNI_VENTASD' => 7]);
        $this->ticket('7', '', '03', 'B900')->assertSee('Artículo 7750182006088')->assertSee('1 x 7.00');
    }
}
