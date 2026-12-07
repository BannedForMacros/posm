<?php

namespace Tests\Unit;

use App\Support\PagosVenta;
use Illuminate\Validation\ValidationException;
use Tests\TestCase;

class PagosVentaTest extends TestCase
{
    private const FORMAS = [
        1 => ['descripcion' => 'Efectivo', 'efectivo' => true],
        2 => ['descripcion' => 'Tarjeta', 'efectivo' => false],
        3 => ['descripcion' => 'Yape', 'efectivo' => false],
    ];

    private function errores(array $pagos, float $total): array
    {
        try {
            PagosVenta::distribuir($pagos, $total, self::FORMAS);
        } catch (ValidationException $e) {
            return $e->errors();
        }
        $this->fail('Se esperaba un error de validación.');
    }

    public function test_sin_pagos_asume_efectivo_exacto(): void
    {
        $r = PagosVenta::distribuir([], 25.5, self::FORMAS);

        $this->assertSame([['forma_pago_id' => 1, 'recibido' => 25.5, 'aplicado' => 25.5, 'referencia' => null]], $r['pagos']);
        $this->assertSame(0.0, $r['vuelto']);
    }

    public function test_efectivo_con_vuelto_graba_el_monto_aplicado(): void
    {
        $r = PagosVenta::distribuir([['forma_pago_id' => 1, 'monto' => 50]], 37.8, self::FORMAS);

        $this->assertSame(12.2, $r['vuelto']);
        $this->assertSame(50.0, $r['recibido']);
        $this->assertSame(37.8, $r['pagos'][0]['aplicado']);
    }

    public function test_pago_mixto_tarjeta_y_efectivo(): void
    {
        $r = PagosVenta::distribuir([
            ['forma_pago_id' => 2, 'monto' => 60, 'referencia' => ' 123456 '],
            ['forma_pago_id' => 1, 'monto' => 50],
        ], 100, self::FORMAS);

        $this->assertSame(10.0, $r['vuelto']);
        $this->assertSame(60.0, $r['pagos'][0]['aplicado']);
        $this->assertSame('123456', $r['pagos'][0]['referencia']);
        $this->assertSame(40.0, $r['pagos'][1]['aplicado']);
        $this->assertEqualsWithDelta(100, array_sum(array_column($r['pagos'], 'aplicado')), 0.001);
    }

    public function test_falta_cobrar(): void
    {
        $errores = $this->errores([['forma_pago_id' => 3, 'monto' => 20]], 30);

        $this->assertStringContainsString('Falta cobrar S/ 10.00', $errores['pagos'][0]);
    }

    public function test_tarjeta_o_yape_no_pueden_superar_el_total(): void
    {
        $errores = $this->errores([['forma_pago_id' => 2, 'monto' => 40]], 30);

        $this->assertStringContainsString('no pueden superar el total', $errores['pagos'][0]);
    }

    public function test_forma_de_pago_inexistente_o_monto_cero(): void
    {
        $this->assertArrayHasKey('pagos.0.forma_pago_id', $this->errores([['forma_pago_id' => 99, 'monto' => 10]], 10));
        $this->assertArrayHasKey('pagos.1.monto', $this->errores([['forma_pago_id' => 1, 'monto' => 10], ['forma_pago_id' => 2, 'monto' => 0]], 10));
    }

    public function test_redondea_a_centimos_sin_falsos_faltantes(): void
    {
        $r = PagosVenta::distribuir([['forma_pago_id' => 3, 'monto' => 0.1], ['forma_pago_id' => 1, 'monto' => 0.2]], 0.3, self::FORMAS);

        $this->assertSame(0.0, $r['vuelto']);
    }
}
