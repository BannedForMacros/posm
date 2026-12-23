<?php

namespace Tests\Feature\Caja;

use App\Models\Caja;
use App\Models\User;
use App\Services\Autorizador;
use App\Support\TenantContext;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Tests\Concerns\CreaEsquemaNegocio;
use Tests\TestCase;

class PinYAutorizacionesTest extends TestCase
{
    use CreaEsquemaNegocio;
    use RefreshDatabase;

    private const RUC = '20100070970';

    private $empresa;
    private $admin;
    private $cajera;

    protected function setUp(): void
    {
        parent::setUp();
        $this->crearEsquemaNegocio();
        [$this->empresa, $this->admin] = $this->empresaConUsuario(self::RUC);
        $this->cajera = $this->miembro('operador', 'Ana');
    }

    private function miembro(string $rol, string $nombre): User
    {
        $u = User::factory()->create(['ruc' => null, 'name' => $nombre]);
        $this->empresa->users()->attach($u->id, ['rol' => $rol, 'activo' => true]);

        return $u;
    }

    private function poner(User $u, $pin, string $password = 'password')
    {
        return $this->actingAs($u)->putJson('/api/mi-pin', ['pin' => $pin, 'password' => $password]);
    }

    private function hash(User $u): ?string
    {
        return DB::table('empresa_user')->where('user_id', $u->id)->where('empresa_id', $this->empresa->id)->value('pin');
    }

    public function test_quien_administra_crea_su_pin_y_sirve_para_autorizar(): void
    {
        $this->actingAs($this->admin)->getJson('/api/mi-pin')->assertExactJson(['aplica' => true, 'tiene_pin' => false]);
        $this->poner($this->admin, '0258')->assertOk()->assertJsonPath('tiene_pin', true);
        $this->assertNotSame('0258', $this->hash($this->admin));
        $this->assertTrue(Hash::check('0258', $this->hash($this->admin)));

        $this->actingAs($this->cajera)->getJson('/api/mi-pin'); // fija la empresa activa
        $this->assertSame($this->empresa->id, app(TenantContext::class)->id());
        $this->assertSame($this->admin->id, Autorizador::exigir($this->cajera, ['Descuento'], '0258'));
    }

    public function test_rechaza_pin_debil_mal_escrito_o_sin_contrasena(): void
    {
        foreach (['0000', '1234', '4321', '7890', '123456', '1212', '123123', '999999', '123', '1234567', '12a4', null] as $malo) {
            $this->poner($this->admin, $malo)->assertJsonValidationErrors(['pin']);
        }
        $this->poner($this->admin, '1234')->assertJsonPath('errors.pin.0', fn ($m) => str_contains($m, 'fácil de adivinar'));
        $this->poner($this->admin, 2581)->assertJsonValidationErrors(['pin']); // como número perdería el cero inicial
        $this->poner($this->admin, '2581', 'otra')->assertJsonValidationErrors(['password']);
        $this->assertNull($this->hash($this->admin));
        for ($i = 0; $i < 4; $i++) {
            $this->poner($this->admin, '2581', 'otra');
        }
        $this->poner($this->admin, '2581')->assertJsonPath('errors.password.0', fn ($m) => str_contains($m, 'Demasiados intentos'));
    }

    public function test_dos_administradores_no_comparten_pin_pero_cada_uno_puede_repetir_el_suyo(): void
    {
        $socio = $this->miembro('admin', 'Socio');
        $this->poner($this->admin, '2581')->assertOk();
        $this->poner($socio, '2581')->assertJsonPath('errors.pin.0', 'Ese PIN no está disponible. Elige otro.');
        $this->poner($socio, '9034')->assertOk();
        $this->poner($this->admin, '2581')->assertOk();
    }

    public function test_la_cajera_no_tiene_pin_y_al_superadmin_sin_membresia_se_le_explica(): void
    {
        $this->poner($this->cajera, '2581')->assertForbidden();

        $super = User::factory()->create(['is_superadmin' => true, 'ruc' => null]);
        $sesion = fn () => $this->actingAs($super)->withSession(['empresa_activa_id' => $this->empresa->id]);
        $sesion()->getJson('/api/mi-pin')->assertExactJson(['aplica' => false, 'tiene_pin' => false]);
        $sesion()->putJson('/api/mi-pin', ['pin' => '2581', 'password' => 'password'])
            ->assertJsonPath('errors.pin.0', fn ($m) => str_contains($m, 'superadministrador'));
    }

    public function test_la_caja_guarda_sus_reglas_de_descuento_precio_y_ticket(): void
    {
        $caja = Caja::activasDe(self::RUC)->first();
        $base = ['nombre' => $caja->nombre, 'comprobante_defecto' => '03', 'cierre_ciego' => false, 'vender_sin_stock' => false, 'estado' => true];
        $guardar = fn (array $extra) => $this->actingAs($this->admin)->putJson("/api/cajas/{$caja->id}", $base + $extra);

        $guardar(['descuento_maximo' => 7.5, 'permite_cambiar_precio' => true, 'ancho_ticket' => 58, 'imprimir_ticket' => true])->assertOk()
            ->assertJsonPath('caja.descuento_maximo', 7.5)->assertJsonPath('caja.permite_cambiar_precio', true)
            ->assertJsonPath('caja.ancho_ticket', 58)->assertJsonPath('caja.imprimir_ticket', true);
        $guardar([])->assertOk()->assertJsonPath('caja.descuento_maximo', 7.5); // quien no los manda no los borra
        $guardar(['descuento_maximo' => 101])->assertJsonValidationErrors(['descuento_maximo']);
        $guardar(['descuento_maximo' => null])->assertJsonValidationErrors(['descuento_maximo']);
        $guardar(['ancho_ticket' => 70])->assertJsonValidationErrors(['ancho_ticket']);
    }

    public function test_el_historial_de_autorizaciones_es_de_la_empresa_y_solo_para_quien_administra(): void
    {
        $this->actingAs($this->cajera)->getJson('/api/autorizaciones')->assertForbidden();
        Autorizador::registrar($this->cajera, $this->admin->id, 'descuento', 'Descuento de 30 % en Café', 'B001-7');
        Autorizador::registrar($this->admin, $this->admin->id, 'anulacion', 'Se equivocó de cliente', 'B001-8');
        DB::table('autorizaciones')->insert(['ruc' => '20117332714', 'tipo' => 'precio', 'solicitado_por' => 1, 'autorizado_por' => 1, 'detalle' => 'ajena', 'created_at' => now(), 'updated_at' => now()]);

        $ver = fn (string $q = '') => $this->actingAs($this->admin)->getJson("/api/autorizaciones{$q}")->assertOk();
        $ver()->assertJsonPath('total', 2)->assertJsonPath('autorizaciones.0.propia', true)
            ->assertJsonPath('autorizaciones.1.solicita', 'Ana')->assertJsonPath('autorizaciones.1.propia', false)->assertJsonPath('autorizaciones.1.tipo_nombre', 'Descuento');
        $ver('?tipo=anulacion')->assertJsonPath('total', 1);
        $ver('?buscar=ana+b001-7')->assertJsonPath('total', 1);
    }
}
