<?php

namespace Tests\Feature\Articulos;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\Concerns\CreaEsquemaNegocio;
use Tests\TestCase;

class UnidadMedidaMantenedorTest extends TestCase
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

    private function crear(array $datos = [], $user = null)
    {
        return $this->actingAs($user ?? $this->user)->postJson('/api/unidades-medida', array_merge([
            'unidad' => 'Saco 50 kg', 'siglasunat' => 'SA', 'abreviatura' => 'Saco',
        ], $datos));
    }

    public function test_lista_las_del_sistema_y_solo_las_propias_de_la_empresa(): void
    {
        $this->crear()->assertCreated();
        $this->crear(['unidad' => 'Six pack', 'siglasunat' => 'PK'], $this->otro)->assertCreated();

        $res = $this->actingAs($this->user)->getJson('/api/unidades-medida')->assertOk();
        $nombres = collect($res->json())->pluck('unidad')->all();

        $this->assertContains('unidad', $nombres);
        $this->assertContains('saco 50 kg', $nombres);
        $this->assertNotContains('six pack', $nombres);
        $this->assertTrue(collect($res->json())->firstWhere('unidad', 'saco 50 kg')['propia']);
        $this->assertFalse(collect($res->json())->firstWhere('unidad', 'unidad')['propia']);
    }

    public function test_valida_nombre_codigo_sunat_y_duplicados(): void
    {
        $this->crear(['unidad' => '', 'siglasunat' => 'XYZ'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['unidad', 'siglasunat']);

        // Duplicado con una del sistema (sin importar mayúsculas)
        $this->crear(['unidad' => 'KILOGRAMO', 'siglasunat' => 'KGM'])->assertJsonValidationErrors(['unidad']);

        $this->crear()->assertCreated();
        $this->crear(['unidad' => '  saco   50 KG '])->assertJsonValidationErrors(['unidad']);

        // Otra empresa sí puede tener una con el mismo nombre
        $this->crear([], $this->otro)->assertCreated();
    }

    public function test_no_se_pueden_modificar_las_del_sistema_ni_las_de_otra_empresa(): void
    {
        $this->actingAs($this->user)->putJson('/api/unidades-medida/1', ['unidad' => 'x', 'siglasunat' => 'NIU'])->assertForbidden();
        $this->actingAs($this->user)->deleteJson('/api/unidades-medida/1')->assertForbidden();

        $this->crear([], $this->otro)->assertCreated();
        $ajena = DB::table('unidadmedida')->where('ruc', self::OTRO_RUC)->value('codunidad');
        $this->actingAs($this->user)->putJson("/api/unidades-medida/{$ajena}", ['unidad' => 'mía', 'siglasunat' => 'NIU'])->assertNotFound();
        $this->actingAs($this->user)->deleteJson("/api/unidades-medida/{$ajena}")->assertNotFound();
    }

    public function test_editar_y_desactivar_una_unidad_propia(): void
    {
        $id = $this->crear()->json('data.codunidad');

        $this->actingAs($this->user)->putJson("/api/unidades-medida/{$id}", [
            'unidad' => 'Saco 25 kg', 'siglasunat' => 'SA', 'abreviatura' => 'Sc', 'estado' => false,
        ])->assertOk();

        $this->assertDatabaseHas('unidadmedida', ['codunidad' => $id, 'unidad' => 'saco 25 kg', 'estado' => false]);
        // Desactivada: no aparece en la lista para crear artículos, sí en el mantenedor.
        $this->assertNotContains($id, collect($this->actingAs($this->user)->getJson('/api/unidades-medida')->json())->pluck('codunidad'));
        $this->assertContains($id, collect($this->actingAs($this->user)->getJson('/api/unidades-medida?todas=1')->json())->pluck('codunidad'));
    }

    public function test_no_elimina_una_unidad_usada_por_articulos(): void
    {
        $id = $this->crear()->json('data.codunidad');
        $this->crearArticulo(self::RUC, ['codunidad' => $id]);

        $this->actingAs($this->user)->deleteJson("/api/unidades-medida/{$id}")
            ->assertUnprocessable()
            ->assertJsonPath('message', fn ($m) => str_contains($m, 'un artículo'));

        DB::table('articulos')->update(['codunidad' => 1]);
        $this->actingAs($this->user)->deleteJson("/api/unidades-medida/{$id}")->assertOk();
        $this->assertDatabaseMissing('unidadmedida', ['codunidad' => $id]);
    }

    public function test_un_articulo_no_puede_usar_la_unidad_de_otra_empresa(): void
    {
        $this->crear([], $this->otro)->assertCreated();
        $ajena = DB::table('unidadmedida')->where('ruc', self::OTRO_RUC)->value('codunidad');
        $propia = $this->crear(['unidad' => 'Rollo 100 m', 'siglasunat' => 'RO'])->json('data.codunidad');

        $this->actingAs($this->user)->postJson('/api/articulos-manage', ['nombrearticulo' => 'Cable', 'codunidad' => $ajena])
            ->assertJsonValidationErrors(['codunidad']);
        $this->actingAs($this->user)->postJson('/api/articulos-manage', ['nombrearticulo' => 'Cable', 'codunidad' => $propia])
            ->assertCreated()
            ->assertJsonPath('data.codunidad', $propia);
    }
}
