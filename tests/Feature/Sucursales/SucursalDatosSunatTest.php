<?php

namespace Tests\Feature\Sucursales;

use App\Support\Ubigeo;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\Concerns\CreaEsquemaNegocio;
use Tests\TestCase;

class SucursalDatosSunatTest extends TestCase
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

    private function datos(array $cambios = []): array
    {
        return array_merge([
            'nombre' => 'Tienda Centro',
            'cod_establecimiento' => '0001',
            'direccion' => 'Av. España 1234',
            'ubigeo' => '130101',
        ], $cambios);
    }

    private function crear(array $cambios = [], $user = null)
    {
        return $this->actingAs($user ?? $this->user)->postJson('/api/sucursales', $this->datos($cambios));
    }

    public function test_crea_sucursal_con_ubigeo_y_codigo_de_establecimiento(): void
    {
        $this->crear()->assertCreated()
            ->assertJsonPath('data.cod_establecimiento', '0001')
            ->assertJsonPath('data.departamento', 'LA LIBERTAD')
            ->assertJsonPath('data.provincia', 'TRUJILLO');

        $this->assertDatabaseHas('sucursal', ['user_ruc' => self::RUC, 'ubigeo' => '130101', 'estado' => 1]);
    }

    public function test_valida_campos_obligatorios_y_formatos(): void
    {
        $this->crear(['nombre' => '', 'cod_establecimiento' => '12', 'direccion' => '', 'ubigeo' => '1301'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['nombre', 'cod_establecimiento', 'direccion', 'ubigeo']);

        $this->crear(['ubigeo' => '990101'])->assertJsonValidationErrors(['ubigeo']); // departamento inexistente
        $this->crear(['ubigeo' => '130001'])->assertJsonValidationErrors(['ubigeo']); // provincia 00
        $this->crear(['ubigeo' => '130199'])->assertJsonValidationErrors(['ubigeo']); // distrito inexistente
    }

    public function test_codigo_y_nombre_unicos_por_empresa(): void
    {
        $this->crear()->assertCreated();

        $this->crear(['nombre' => 'Otra tienda'])->assertJsonValidationErrors(['cod_establecimiento']);
        $this->crear(['cod_establecimiento' => '0002', 'nombre' => 'TIENDA CENTRO'])->assertJsonValidationErrors(['nombre']);

        // Otra empresa puede repetir código y nombre
        $this->crear([], $this->otro)->assertCreated();
    }

    public function test_editar_completa_los_datos_y_no_choca_consigo_misma(): void
    {
        $id = DB::table('sucursal')->insertGetId(['user_ruc' => self::RUC, 'nombre' => 'principal', 'estado' => 1, 'created_at' => now(), 'updated_at' => now()]);

        $this->actingAs($this->user)->putJson("/api/sucursales/{$id}", $this->datos(['nombre' => 'principal', 'cod_establecimiento' => '0000']))
            ->assertOk();
        $this->actingAs($this->user)->putJson("/api/sucursales/{$id}", $this->datos(['nombre' => 'principal', 'cod_establecimiento' => '0000']))
            ->assertOk();

        $this->assertDatabaseHas('sucursal', ['id' => $id, 'cod_establecimiento' => '0000', 'distrito' => 'TRUJILLO']);
    }

    public function test_no_se_puede_tocar_la_sucursal_de_otra_empresa(): void
    {
        $id = $this->crear([], $this->otro)->json('data.id');

        $this->actingAs($this->user)->putJson("/api/sucursales/{$id}", $this->datos())->assertNotFound();
        $this->actingAs($this->user)->deleteJson("/api/sucursales/{$id}")->assertNotFound();
        $this->assertCount(0, $this->actingAs($this->user)->getJson('/api/sucursales')->json());
    }

    public function test_no_elimina_una_sucursal_con_almacenes_activos(): void
    {
        $this->crearAlmacen(self::RUC);
        $id = DB::table('sucursal')->where('user_ruc', self::RUC)->value('id');

        $this->actingAs($this->user)->deleteJson("/api/sucursales/{$id}")->assertUnprocessable();

        DB::table('almacen')->update(['estado' => 0]);
        $this->actingAs($this->user)->deleteJson("/api/sucursales/{$id}")->assertOk();
        $this->assertDatabaseHas('sucursal', ['id' => $id, 'estado' => 0]);
    }

    public function test_la_venta_guarda_los_datos_del_establecimiento(): void
    {
        $almacen = $this->crearAlmacen(self::RUC);
        DB::table('sucursal')->where('user_ruc', self::RUC)->update([
            'cod_establecimiento' => '0003', 'ubigeo' => '130101', 'departamento' => 'LA LIBERTAD',
            'provincia' => 'TRUJILLO', 'distrito' => 'TRUJILLO', 'direccion' => 'Jr. Pizarro 100',
        ]);
        $art = $this->crearArticulo(self::RUC);
        $this->ponerStock(self::RUC, $almacen, $art, 5);
        $this->crearSerie(self::RUC, '12', 'T001');
        $this->abrirTurno($this->user, self::RUC);

        $this->actingAs($this->user)->postJson('/api/ventas', [
            'cod_documento' => '12', 'seri_venta' => 'T001', 'almacen_id' => $almacen,
            'detalles' => [['cod_articulo' => $art, 'cantidad' => 1, 'precio_unitario' => 10]],
        ])->assertCreated();

        $this->assertDatabaseHas('ventas', [
            'CODIGOSUCURSAL' => '0003', 'UBIGEOSUCURSAL' => '130101', 'DISTRITOSUCURSAL' => 'TRUJILLO',
            'DIRECCIONSUCURSAL' => 'Jr. Pizarro 100',
        ]);
    }

    public function test_provincia_y_distrito_salen_del_catalogo_inei(): void
    {
        $this->crear(['ubigeo' => '150131', 'provincia' => 'lo que sea', 'distrito' => 'ignorado'])
            ->assertCreated()
            ->assertJsonPath('data.departamento', 'LIMA')
            ->assertJsonPath('data.provincia', 'LIMA')
            ->assertJsonPath('data.distrito', 'SAN ISIDRO');
    }

    public function test_catalogo_inei_completo(): void
    {
        $catalogo = Ubigeo::catalogo();
        $this->assertCount(25, $catalogo['departamentos']);
        $this->assertCount(196, $catalogo['provincias']);
        $this->assertCount(1892, $catalogo['distritos']);
        $this->assertSame('TRUJILLO', Ubigeo::distrito('130101'));
        $this->assertSame('CALLAO', Ubigeo::provincia('070101'));
        $this->assertTrue(Ubigeo::esValido('010101'));
        $this->assertFalse(Ubigeo::esValido('260101'));
        $this->assertFalse(Ubigeo::esValido('15010'));
    }
}
