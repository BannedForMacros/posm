<?php

namespace Tests\Feature\Promociones;

use App\Models\Promocion;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\Concerns\CreaEsquemaNegocio;
use Tests\TestCase;

class PromocionTest extends TestCase
{
    use CreaEsquemaNegocio;
    use RefreshDatabase;

    private const RUC = '20100070970';
    private const OTRO_RUC = '20117332714';

    private $empresa;
    private $admin;
    private int $articulo;

    protected function setUp(): void
    {
        parent::setUp();
        $this->crearEsquemaNegocio();
        [$this->empresa, $this->admin] = $this->empresaConUsuario(self::RUC);
        $this->articulo = $this->crearArticulo(self::RUC, ['nombrearticulo' => 'Café molido', 'codigo' => 'CAF-1']);
        DB::table('familia')->insert(['ruc' => self::RUC, 'codfamilia' => '001', 'familia' => 'ABARROTES']);
        Carbon::setTestNow('2026-12-23 10:00:00'); // miércoles
    }

    private function datos(array $extra = []): array
    {
        return array_merge([
            'nombre' => 'Oferta', 'tipo' => 'porcentaje', 'valor' => 20, 'lleva' => null, 'paga' => null, 'desde' => null,
            'alcance' => 'articulo', 'codarticulo' => $this->articulo, 'codfamilia' => null,
            'inicia' => '2026-12-23', 'termina' => null, 'dias' => null, 'activa' => true,
        ], $extra);
    }

    private function crear(array $extra = [])
    {
        return $this->actingAs($this->admin)->postJson('/api/promociones', $this->datos($extra));
    }

    public function test_crea_cada_tipo_y_limpia_lo_que_no_le_corresponde(): void
    {
        $this->crear(['lleva' => 3, 'desde' => 9])->assertCreated()
            ->assertJsonPath('promocion.valor', 20)->assertJsonPath('promocion.lleva', null)->assertJsonPath('promocion.desde', null)
            ->assertJsonPath('promocion.estado', 'vigente')->assertJsonPath('promocion.articulo.nombre', 'Café molido');
        $this->crear(['tipo' => 'precio', 'valor' => 4.5, 'alcance' => 'familia', 'codfamilia' => '001'])->assertCreated()
            ->assertJsonPath('promocion.codarticulo', null)->assertJsonPath('promocion.familia', 'ABARROTES');
        $this->crear(['tipo' => 'lleva_paga', 'valor' => 50, 'lleva' => 3, 'paga' => 2, 'alcance' => 'todo'])->assertCreated()
            ->assertJsonPath('promocion.valor', null)->assertJsonPath('promocion.paga', 2);
        $this->crear(['tipo' => 'por_cantidad', 'valor' => 10, 'desde' => 0.5, 'dias' => [7, 6]])->assertCreated()
            ->assertJsonPath('promocion.desde', 0.5)->assertJsonPath('promocion.dias', [6, 7])->assertJsonPath('promocion.aplica_hoy', false);
        $this->crear(['dias' => [1, 2, 3, 4, 5, 6, 7]])->assertJsonPath('promocion.dias', null);
    }

    public function test_rechaza_lo_que_no_tiene_sentido(): void
    {
        $falla = fn (array $extra, string $campo) => $this->crear($extra)->assertJsonValidationErrors([$campo]);
        $falla(['nombre' => ' '], 'nombre');
        $falla(['tipo' => 'gratis'], 'tipo');
        $falla(['valor' => 0], 'valor');
        $falla(['valor' => 101], 'valor');
        $falla(['valor' => 'abc'], 'valor');
        $falla(['tipo' => 'precio', 'valor' => 0], 'valor');
        $falla(['tipo' => 'precio', 'valor' => 5, 'alcance' => 'todo'], 'alcance');
        $falla(['tipo' => 'lleva_paga', 'lleva' => 2, 'paga' => 2], 'paga');
        $falla(['tipo' => 'lleva_paga', 'lleva' => 2, 'paga' => 3], 'paga');
        $falla(['tipo' => 'lleva_paga', 'lleva' => 1, 'paga' => 0], 'lleva');
        $falla(['tipo' => 'por_cantidad', 'valor' => 10], 'desde');
        $falla(['codarticulo' => null], 'codarticulo');
        $falla(['alcance' => 'familia', 'codfamilia' => '999'], 'codfamilia');
        $falla(['termina' => '2026-12-22'], 'termina');
        $falla(['dias' => [8]], 'dias.0');
        $falla(['termina' => '2026-12-24', 'dias' => [1]], 'dias'); // miércoles y jueves: nunca cae lunes
        $falla(['codarticulo' => $this->crearArticulo(self::OTRO_RUC)], 'codarticulo');
        $this->assertSame(0, Promocion::count());
    }

    public function test_solo_quien_administra_y_solo_las_de_su_empresa(): void
    {
        $id = $this->crear()->json('promocion.id');
        $cajera = User::factory()->create(['ruc' => null]);
        $this->empresa->users()->attach($cajera->id, ['rol' => 'operador', 'activo' => true]);
        foreach ([['getJson', '/api/promociones'], ['getJson', '/api/promociones/articulos?buscar=caf'], ['deleteJson', "/api/promociones/{$id}"]] as [$metodo, $url]) {
            $this->actingAs($cajera)->{$metodo}($url)->assertForbidden();
        }
        $this->actingAs($cajera)->postJson('/api/promociones', $this->datos())->assertForbidden();

        [, $ajeno] = $this->empresaConUsuario(self::OTRO_RUC, 'Otra');
        $this->actingAs($ajeno)->getJson('/api/promociones')->assertOk()->assertJsonCount(0, 'promociones');
        $this->actingAs($ajeno)->putJson("/api/promociones/{$id}", $this->datos())->assertNotFound();
        $this->actingAs($ajeno)->patchJson("/api/promociones/{$id}/activa", ['activa' => false])->assertNotFound();
        $this->actingAs($ajeno)->deleteJson("/api/promociones/{$id}")->assertNotFound();
        $this->assertTrue(Promocion::find($id)->activa);
    }

    public function test_estados_pausa_y_vigentes_de_hoy(): void
    {
        $vigente = $this->crear(['termina' => '2026-12-23'])->json('promocion.id'); // el último día todavía vale
        $this->crear(['inicia' => '2026-12-24'])->assertJsonPath('promocion.estado', 'programada');
        $this->crear(['inicia' => '2026-12-01', 'termina' => '2026-12-22'])->assertJsonPath('promocion.estado', 'vencida');
        $sabados = $this->crear(['dias' => [6]])->assertJsonPath('promocion.estado', 'vigente')->json('promocion.id');
        $pausada = $this->crear()->json('promocion.id');
        $this->actingAs($this->admin)->patchJson("/api/promociones/{$pausada}/activa", ['activa' => false])->assertOk()->assertJsonPath('promocion.estado', 'pausada');

        $hoy = Promocion::vigentesDe(self::RUC);
        $this->assertSame([$vigente], $hoy->pluck('id')->all());
        $this->assertSame(['id', 'nombre', 'tipo', 'valor', 'lleva', 'paga', 'desde', 'alcance', 'codarticulo', 'codfamilia'], array_keys($hoy[0]));
        $this->assertContains($sabados, Promocion::vigentesDe(self::RUC, new \DateTime('2026-12-26'))->pluck('id'));
        $this->assertCount(0, Promocion::vigentesDe(self::OTRO_RUC));
    }

    public function test_busca_articulos_sin_tildes_por_palabras_y_codigo(): void
    {
        $this->crearArticulo(self::RUC, ['nombrearticulo' => 'Café en grano', 'codigo' => 'CAF-2']);
        $this->crearArticulo(self::RUC, ['nombrearticulo' => 'Café viejo', 'codigo' => 'CAF-3', 'estado' => 0]);
        $this->crearArticulo(self::OTRO_RUC, ['nombrearticulo' => 'Café ajeno', 'codigo' => 'CAF-4']);
        $buscar = fn (string $t) => $this->actingAs($this->admin)->getJson('/api/promociones/articulos?buscar='.urlencode($t))->assertOk();
        $buscar('cafe')->assertJsonCount(2);
        $buscar('molido caf')->assertJsonCount(1)->assertJsonPath('0.codarticulo', $this->articulo);
        $buscar('caf-2')->assertJsonCount(1);
        $buscar('%')->assertJsonCount(0);
        $buscar('')->assertJsonCount(0);
    }
}
