<?php

namespace Tests\Feature\Compras;

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Tests\Concerns\CreaEsquemaNegocio;
use Tests\TestCase;

class CompraAlmacenTest extends TestCase
{
    use CreaEsquemaNegocio;
    use RefreshDatabase;

    private const RUC = '20100070970';
    private const OTRO_RUC = '20117332714';

    private $user;
    private int $almacen;
    private int $proveedor;

    protected function setUp(): void
    {
        parent::setUp();
        $this->crearEsquemaNegocio();

        Schema::create('proveedores', function (Blueprint $t) {
            $t->id();
            $t->string('user_ruc', 11);
            $t->string('ruc', 11);
            $t->string('razon_social', 200);
        });
        Schema::create('tipo_documento', function (Blueprint $t) {
            $t->id();
            $t->string('descripcion', 100);
        });
        Schema::create('facturacion', function (Blueprint $t) {
            $t->id();
            $t->smallInteger('tipo_documento');
            $t->string('num_serie', 50);
            $t->string('num_documento', 50);
            $t->unsignedBigInteger('cod_proveedor');
            $t->timestamp('fecha');
            $t->decimal('valor_compra', 18, 2);
            $t->smallInteger('estado')->default(1);
            $t->unsignedBigInteger('sucursal_id')->nullable();
            $t->unsignedBigInteger('almacen_id')->nullable();
            $t->timestamps();
        });

        [, $this->user] = $this->empresaConUsuario(self::RUC);
        $this->almacen = $this->crearAlmacen(self::RUC, 'Central');
        DB::table('tipo_documento')->insert(['id' => 1, 'descripcion' => 'Factura']);
        $this->proveedor = DB::table('proveedores')->insertGetId(['user_ruc' => self::RUC, 'ruc' => '20512345678', 'razon_social' => 'Proveedor SAC']);
    }

    private function compra(array $datos = []): int
    {
        return DB::table('facturacion')->insertGetId(array_merge([
            'tipo_documento' => 1, 'num_serie' => 'F001', 'num_documento' => '1', 'cod_proveedor' => $this->proveedor,
            'fecha' => now(), 'valor_compra' => 50, 'estado' => 1, 'created_at' => now(), 'updated_at' => now(),
        ], $datos));
    }

    public function test_el_listado_muestra_el_almacen_y_la_sucursal_de_la_compra(): void
    {
        $sucursal = DB::table('sucursal_almacen')->where('almacen_id', $this->almacen)->value('sucursal_id');
        $this->compra(['almacen_id' => $this->almacen, 'sucursal_id' => $sucursal]);

        $this->actingAs($this->user)->getJson('/api/compras')
            ->assertOk()
            ->assertJsonPath('0.almacen_nombre', 'Central')
            ->assertJsonPath('0.sucursal_nombre', 'Sucursal Central');
    }

    public function test_rechaza_registrar_la_compra_en_un_almacen_de_otra_empresa(): void
    {
        $ajeno = $this->crearAlmacen(self::OTRO_RUC, 'Ajeno');

        $this->actingAs($this->user)->postJson('/api/compras', [
            'tipo_documento' => 1, 'num_serie' => 'F001', 'num_documento' => '9', 'cod_proveedor' => $this->proveedor,
            'fecha' => '2026-12-01', 'valor_compra' => 10, 'generar_almacen' => true, 'almacen_id' => $ajeno,
            'detalles' => [['cod_articulo' => 1, 'cantidad' => 1, 'precio_unitario' => 10]],
        ])->assertUnprocessable()->assertJsonValidationErrors(['almacen_id']);

        $this->assertSame(0, DB::table('facturacion')->count());
    }

    public function test_la_migracion_recupera_el_almacen_de_compras_anteriores(): void
    {
        $id = $this->compra();
        DB::table('warehouse_document')->insert([
            'ruc' => self::RUC, 'almacen_id' => $this->almacen, 'facturacion_id' => $id, 'operacion_id' => 1,
            'tipo_movimiento' => 'INGRESO', 'fecha' => now(), 'estado' => 1, 'created_at' => now(), 'updated_at' => now(),
        ]);

        (require base_path('database/migrations/2026_12_07_000004_almacen_en_compras.php'))->up();

        $this->assertSame($this->almacen, (int) DB::table('facturacion')->where('id', $id)->value('almacen_id'));
        $this->assertNotNull(DB::table('facturacion')->where('id', $id)->value('sucursal_id'));
    }
}
