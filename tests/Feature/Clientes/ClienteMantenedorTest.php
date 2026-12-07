<?php

namespace Tests\Feature\Clientes;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\Concerns\CreaEsquemaNegocio;
use Tests\TestCase;

class ClienteMantenedorTest extends TestCase
{
    use CreaEsquemaNegocio;
    use RefreshDatabase;

    private const RUC = '20100070970';
    private const OTRO_RUC = '20117332714';

    private $user;
    private $otro;

    protected function setUp(): void
    {
        parent::setUp();
        $this->crearEsquemaNegocio();
        [, $this->user] = $this->empresaConUsuario(self::RUC);
        [, $this->otro] = $this->empresaConUsuario(self::OTRO_RUC, 'Otra');
    }

    private function registrar(array $datos = [], $user = null)
    {
        return $this->actingAs($user ?? $this->user)->postJson('/api/clientes', array_merge([
            'numero_documento' => '46779354',
            'razon_social' => 'Juan Pérez',
            'direccion' => 'Jr. Unión 123',
            'correo' => 'JUAN@Correo.com',
            'telefono' => '987 654 321',
        ], $datos));
    }

    public function test_registra_un_cliente_con_dni_y_normaliza_los_datos(): void
    {
        $this->registrar()->assertCreated()
            ->assertJsonPath('data.tipo_documento', 'DNI')
            ->assertJsonPath('data.razon_social', 'JUAN PÉREZ')
            ->assertJsonPath('data.correo', 'juan@correo.com')
            ->assertJsonPath('data.telefono', '987654321');

        $this->assertDatabaseHas('clientes', ['ruc_empresa' => self::RUC, 'numero_documento' => '46779354', 'fuente' => 'manual']);
    }

    public function test_valida_documento_nombre_correo_y_telefono(): void
    {
        $this->registrar(['numero_documento' => '123', 'razon_social' => '', 'correo' => 'no-es-correo', 'telefono' => '12'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['numero_documento', 'razon_social', 'correo', 'telefono']);

        $this->registrar(['numero_documento' => '20100070971'])->assertJsonValidationErrors(['numero_documento']); // RUC inválido
        $this->registrar(['numero_documento' => '20100070970', 'razon_social' => 'Supermercados'])
            ->assertCreated()->assertJsonPath('data.tipo_documento', 'RUC');
    }

    public function test_documento_unico_por_empresa(): void
    {
        $this->registrar()->assertCreated();
        $this->registrar()->assertJsonValidationErrors(['numero_documento']);
        $this->registrar([], $this->otro)->assertCreated();
    }

    public function test_lista_solo_los_clientes_de_la_empresa_con_sus_compras(): void
    {
        $id = $this->registrar()->json('data.id');
        $this->registrar(['numero_documento' => '12345678', 'razon_social' => 'Ajeno'], $this->otro);
        DB::table('ventas')->insert([
            ['COD_DOCUMENTO' => '03', 'SERI_VENTA' => 'B001', 'NUME_VENTA' => '1', 'RUCEMPRESA' => self::RUC, 'ID_CLIENTE' => $id, 'FEMI_VENTA' => '2026-12-01'],
            ['COD_DOCUMENTO' => '03', 'SERI_VENTA' => 'B001', 'NUME_VENTA' => '2', 'RUCEMPRESA' => self::RUC, 'ID_CLIENTE' => $id, 'FEMI_VENTA' => '2026-12-05'],
        ]);

        $lista = $this->actingAs($this->user)->getJson('/api/clientes')->assertOk()->json();

        $this->assertCount(1, $lista);
        $this->assertSame(2, $lista[0]['compras']);
        $this->assertSame('2026-12-05', $lista[0]['ultima_compra']);
    }

    public function test_editar_y_no_tocar_clientes_de_otra_empresa(): void
    {
        $id = $this->registrar()->json('data.id');
        $ajeno = $this->registrar([], $this->otro)->json('data.id');

        $this->actingAs($this->user)->putJson("/api/clientes/{$id}", ['numero_documento' => '46779354', 'razon_social' => 'Juan Pérez Ríos'])
            ->assertOk()->assertJsonPath('data.razon_social', 'JUAN PÉREZ RÍOS');

        $this->actingAs($this->user)->putJson("/api/clientes/{$ajeno}", ['numero_documento' => '46779354', 'razon_social' => 'X'])->assertNotFound();
        $this->actingAs($this->user)->deleteJson("/api/clientes/{$ajeno}")->assertNotFound();
    }

    public function test_no_elimina_un_cliente_con_ventas(): void
    {
        $id = $this->registrar()->json('data.id');
        DB::table('ventas')->insert(['COD_DOCUMENTO' => '03', 'SERI_VENTA' => 'B001', 'NUME_VENTA' => '1', 'RUCEMPRESA' => self::RUC, 'ID_CLIENTE' => $id]);

        $this->actingAs($this->user)->deleteJson("/api/clientes/{$id}")->assertUnprocessable();

        DB::table('ventas')->delete();
        $this->actingAs($this->user)->deleteJson("/api/clientes/{$id}")->assertOk();
        $this->assertDatabaseMissing('clientes', ['id' => $id]);
    }

    public function test_el_cliente_registrado_se_encuentra_al_vender(): void
    {
        $this->registrar()->assertCreated();

        $this->actingAs($this->user)->getJson('/api/clientes/buscar?documento=46779354')
            ->assertOk()
            ->assertJsonPath('fuente', 'local')
            ->assertJsonPath('cliente.razon_social', 'JUAN PÉREZ');
    }
}
