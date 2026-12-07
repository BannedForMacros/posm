<?php

namespace Tests\Feature\Articulos;

use App\Services\CodigoArticulo;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\Concerns\CreaEsquemaNegocio;
use Tests\TestCase;

class CodigoCorrelativoTest extends TestCase
{
    use CreaEsquemaNegocio;
    use RefreshDatabase;

    private const RUC = '20100070970';
    private const OTRO_RUC = '20117332714';

    private $user;

    protected function setUp(): void
    {
        parent::setUp();
        $this->crearEsquemaNegocio();
        [, $this->user] = $this->empresaConUsuario(self::RUC);
        $this->empresaConUsuario(self::OTRO_RUC, 'Otra');
    }

    private function crear(array $datos = [])
    {
        return $this->actingAs($this->user)->postJson('/api/articulos-manage', array_merge(['nombrearticulo' => 'Producto'], $datos));
    }

    public function test_sin_codigo_asigna_1_2_3_correlativos(): void
    {
        $this->actingAs($this->user)->getJson('/api/articulos-manage/siguiente-codigo')->assertJsonPath('codigo', '1');
        $this->crear()->assertJsonPath('data.codigo', '1');
        $this->crear()->assertJsonPath('data.codigo', '2');
        $this->crear()->assertJsonPath('data.codigo', '3');
        $this->actingAs($this->user)->getJson('/api/articulos-manage/siguiente-codigo')->assertJsonPath('codigo', '4');
    }

    /** El caso reportado: 2, 3, 0001 y 0001999 → el siguiente debe ser 4, no 2000. */
    public function test_un_codigo_manual_alto_no_hace_saltar_el_correlativo(): void
    {
        foreach (['3', '2', '0001', '0001999'] as $codigo) {
            $this->crearArticulo(self::RUC, ['codigo' => $codigo]);
        }

        $this->actingAs($this->user)->getJson('/api/articulos-manage/siguiente-codigo')->assertJsonPath('codigo', '4');
        $this->crear()->assertJsonPath('data.codigo', '4');
    }

    public function test_salta_los_numeros_ya_usados_a_mano(): void
    {
        $this->crear()->assertJsonPath('data.codigo', '1');
        $this->crear(['codigo' => '2'])->assertCreated();
        $this->crear(['codigo' => '003'])->assertCreated();

        $this->crear()->assertJsonPath('data.codigo', '4');
    }

    public function test_los_codigos_alfanumericos_no_afectan_el_correlativo(): void
    {
        $this->crear(['codigo' => 'ABC-01'])->assertJsonPath('data.codigo', 'ABC-01');
        $this->crear()->assertJsonPath('data.codigo', '1');
    }

    public function test_el_correlativo_es_independiente_por_empresa(): void
    {
        $this->crearArticulo(self::OTRO_RUC, ['codigo' => '1']);
        $this->crearArticulo(self::OTRO_RUC, ['codigo' => '2']);

        $this->crear()->assertJsonPath('data.codigo', '1');
    }

    public function test_no_permite_codigos_numericamente_iguales(): void
    {
        $this->crear(['codigo' => '1'])->assertCreated();

        $this->crear(['codigo' => '0001'])->assertUnprocessable()->assertJsonValidationErrors(['codigo']);
        $this->crear(['codigo' => 'abc'])->assertCreated();
        $this->crear(['codigo' => 'ABC'])->assertJsonValidationErrors(['codigo']);
    }

    public function test_editar_conservando_su_propio_codigo_es_valido(): void
    {
        $id = $this->crear(['codigo' => '0007'])->json('data.codarticulo');

        $this->actingAs($this->user)->putJson("/api/articulos-manage/{$id}", ['nombrearticulo' => 'Renombrado', 'codigo' => '0007'])
            ->assertOk();
    }

    public function test_la_lista_se_ordena_por_codigo_natural(): void
    {
        foreach (['3', '2', '0001', '0001999', 'A-01', '10'] as $codigo) {
            $this->crearArticulo(self::RUC, ['codigo' => $codigo]);
        }

        $codigos = collect($this->actingAs($this->user)->getJson('/api/articulos-manage')->json())->pluck('codigo')->all();
        $this->assertSame(['0001', '2', '3', '10', '0001999', 'A-01'], $codigos);
    }

    public function test_tramo_continuo_inicializa_el_contador(): void
    {
        foreach (['1', '2', '3', '5', '1999'] as $codigo) {
            $this->crearArticulo(self::RUC, ['codigo' => $codigo]);
        }

        $this->assertSame(3, CodigoArticulo::tramoContinuo(self::RUC));
        $this->assertSame('4', CodigoArticulo::vistaPrevia(self::RUC));
        DB::table('correlativos')->insert(['ruc' => self::RUC, 'entidad' => 'articulo', 'ultimo' => 3]);
        DB::transaction(fn () => $this->assertSame('4', CodigoArticulo::reservar(self::RUC)));
        DB::transaction(fn () => $this->assertSame('6', CodigoArticulo::reservar(self::RUC)));
    }
}
