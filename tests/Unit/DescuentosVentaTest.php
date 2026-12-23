<?php

namespace Tests\Unit;

use App\Support\DescuentosVenta;
use App\Support\TotalesVenta;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class DescuentosVentaTest extends TestCase
{
    /** Los mismos casos que valida el POS en JavaScript. */
    public static function casos(): iterable
    {
        foreach (json_decode(file_get_contents(__DIR__.'/../fixtures/totales.json'), true) as $c) {
            yield $c['nombre'] => [$c];
        }
    }

    #[DataProvider('casos')]
    public function test_casos_compartidos_con_el_pos(array $c): void
    {
        $r = DescuentosVenta::calcular($c['lineas'], $c['descuento_global'], $c['promociones']);
        $this->assertEquals($c['esperado']['total'], $r['total']);
        $this->assertEquals($c['esperado']['descuento'], $r['descuento']);
        foreach ($c['esperado']['lineas'] as $i => $l) {
            $this->assertEquals($l['neto'], $r['lineas'][$i]['neto']);
            $this->assertEquals($l['descuento'], $r['lineas'][$i]['descuento']);
            $this->assertSame($l['promocion'], $r['lineas'][$i]['promocion']);
        }

        // Los totales del comprobante cuadran con el cálculo, y neto + IGV = total.
        $t = TotalesVenta::calcular(array_map(fn ($l, $d) => ['cantidad' => $l['cantidad'], 'precio_unitario' => $l['precio'], 'descuento' => $d['descuento']], $c['lineas'], $r['lineas']));
        $this->assertEqualsWithDelta($r['total'], $t['total'], 0.0001);
        $this->assertEqualsWithDelta($t['total'], $t['neto'] + $t['igv'], 0.0001);
    }

    public function test_un_descuento_global_mayor_al_total_se_avisa(): void
    {
        $r = DescuentosVenta::calcular([['cod_articulo' => 1, 'codfamilia' => null, 'cantidad' => 1, 'precio' => 5]], 6, []);
        $this->assertTrue($r['global_excedido']);
        $this->assertEquals(0, $r['total']);
    }
}
