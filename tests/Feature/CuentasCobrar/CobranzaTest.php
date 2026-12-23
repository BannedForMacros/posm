<?php

namespace Tests\Feature\CuentasCobrar;

use App\Models\Caja;
use App\Models\CajaTurno;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\Concerns\CreaEsquemaNegocio;
use Tests\TestCase;

class CobranzaTest extends TestCase
{
    use CreaEsquemaNegocio;
    use RefreshDatabase;

    private const RUC = '20100070970';
    private const OTRO_RUC = '20117332714';
    private const CREDITO = 6;

    private $empresa;
    private $admin;
    private $cajera;
    private Caja $caja;
    private int $cliente;

    protected function setUp(): void
    {
        parent::setUp();
        $this->crearEsquemaNegocio();
        [$this->empresa, $this->admin] = $this->empresaConUsuario(self::RUC);
        $this->cajera = User::factory()->create(['ruc' => null, 'name' => 'Ana']);
        $this->empresa->users()->attach($this->cajera->id, ['rol' => 'operador', 'activo' => true]);
        $this->caja = Caja::activasDe(self::RUC)->first();
        $this->cliente = $this->cliente('ROSA QUISPE', '46779354');
    }

    private function cliente(string $nombre, string $doc, string $ruc = self::RUC): int
    {
        return DB::table('clientes')->insertGetId(['ruc_empresa' => $ruc, 'tipo_documento' => 'DNI', 'numero_documento' => $doc, 'razon_social' => $nombre,
            'fuente' => 'manual', 'created_at' => now(), 'updated_at' => now()]);
    }

    private function deuda(float $monto, int $vence = 10, ?int $cliente = null, string $ruc = self::RUC, string $estado = 'pendiente'): int
    {
        static $n = 0;

        return DB::table('cuentas_cobrar')->insertGetId(['ruc' => $ruc, 'cliente_id' => $cliente ?? $this->cliente, 'cod_documento' => '03', 'serie' => 'B001',
            'numero' => (string) ++$n, 'monto' => $monto, 'saldo' => $monto, 'emitida' => now()->subDays(30)->toDateString(), 'vence' => now()->addDays($vence)->toDateString(),
            'estado' => $estado, 'created_at' => now(), 'updated_at' => now()]);
    }

    private function abrir(User $u, float $monto = 100): int
    {
        return $this->actingAs($u)->postJson('/api/caja/abrir', ['caja_id' => $this->caja->id, 'monto_apertura' => $monto])->assertCreated()->json('turno.id');
    }

    private function cobrar(int $cuenta, float $monto, array $extra = [], ?User $u = null)
    {
        return $this->actingAs($u ?? $this->cajera)->postJson("/api/cuentas-cobrar/{$cuenta}/cobrar",
            array_merge(['forma_pago_id' => 1, 'monto' => $monto, 'clave' => uniqid('', true)], $extra));
    }

    public function test_lista_las_deudas_por_cliente_con_las_vencidas_primero(): void
    {
        $this->deuda(50, 5);
        $moroso = $this->cliente('LUIS VEGA', '40000001');
        $this->deuda(30, -3, $moroso);
        $this->deuda(20, 40, $moroso);
        $this->deuda(99, 1, null, self::RUC, 'anulada');
        $this->deuda(500, -9, null, self::OTRO_RUC);

        $this->actingAs($this->cajera)->getJson('/api/cuentas-cobrar')->assertOk()
            ->assertJsonPath('totales', ['por_cobrar' => 100, 'vencido' => 30, 'clientes' => 2, 'clientes_vencidos' => 1])
            ->assertJsonPath('clientes.0.nombre', 'LUIS VEGA')->assertJsonPath('clientes.0.deuda', 50)->assertJsonPath('clientes.0.vencido', 30)
            ->assertJsonPath('clientes.0.cuentas.0.dias_vencida', 3)->assertJsonPath('clientes.0.cuentas.1.dias_vencida', -40)
            ->assertJsonPath('turno_abierto', false)
            ->assertJsonMissing(['descripcion' => 'Crédito']);
    }

    public function test_cobra_una_parte_y_luego_el_resto(): void
    {
        $cuenta = $this->deuda(100);
        $this->abrir($this->cajera);
        $this->cobrar($cuenta, 40.10)->assertCreated()->assertJsonPath('cuenta.saldo', 59.9)->assertJsonPath('cuenta.estado', 'pendiente')
            ->assertJsonPath('cobranza.usuario', 'Ana');
        $this->cobrar($cuenta, 59.91)->assertJsonValidationErrors(['monto']);
        $this->cobrar($cuenta, 59.90, ['forma_pago_id' => 3, 'referencia' => ' 00123 '])->assertCreated()
            ->assertJsonPath('cuenta.saldo', 0)->assertJsonPath('cuenta.estado', 'pagada')->assertJsonPath('cobranza.referencia', '00123');
        $this->cobrar($cuenta, 1)->assertJsonValidationErrors(['cuenta']);

        $this->actingAs($this->cajera)->getJson('/api/cuentas-cobrar/cobranzas?buscar=quispe')->assertOk()->assertJsonPath('total', 2)->assertJsonPath('cobranzas.0.monto', 59.9);
        $this->actingAs($this->cajera)->getJson('/api/cuentas-cobrar/cobranzas?buscar=nadie')->assertJsonPath('total', 0);
        $id = DB::table('cobranzas')->max('id');
        $this->actingAs($this->cajera)->get("/cuentas-cobrar/cobranzas/{$id}/imprimir")->assertOk()->assertSee('ROSA QUISPE')->assertSee('S/ 59.90')->assertSee('80mm');
    }

    public function test_exige_turno_abierto_y_no_acepta_credito_ni_montos_malos(): void
    {
        $cuenta = $this->deuda(100);
        $this->cobrar($cuenta, 10)->assertJsonValidationErrors(['turno']);
        $this->abrir($this->cajera);
        $this->cobrar($cuenta, 10, ['forma_pago_id' => self::CREDITO])->assertJsonValidationErrors(['forma_pago_id']);
        $this->cobrar($cuenta, 10, ['forma_pago_id' => 77])->assertJsonValidationErrors(['forma_pago_id']);
        foreach ([0, -5, 10.005] as $malo) {
            $this->cobrar($cuenta, $malo)->assertJsonValidationErrors(['monto']);
        }
        $this->cobrar($cuenta, 10, ['clave' => null])->assertJsonValidationErrors(['clave']);
        $this->cobrar($this->deuda(10, 1, null, self::RUC, 'anulada'), 5)->assertJsonValidationErrors(['cuenta']);
        $this->assertSame(0, DB::table('cobranzas')->count());
        $this->assertEquals(100, DB::table('cuentas_cobrar')->where('id', $cuenta)->value('saldo'));
    }

    public function test_reintentar_con_la_misma_clave_no_cobra_dos_veces_ni_con_el_turno_cerrado(): void
    {
        $cuenta = $this->deuda(100);
        $this->abrir($this->cajera, 0);
        $primero = $this->cobrar($cuenta, 30, ['clave' => 'k1'])->assertCreated()->json('cobranza.id');
        $this->cobrar($cuenta, 30, ['clave' => 'k1'])->assertOk()->assertJsonPath('cobranza.id', $primero)->assertJsonPath('cuenta.saldo', 70);
        $this->cobrar($cuenta, 31, ['clave' => 'k1'])->assertJsonValidationErrors(['clave']);
        $this->actingAs($this->cajera)->postJson('/api/caja/cerrar', ['efectivo_contado' => 30])->assertOk();
        $this->cobrar($cuenta, 30, ['clave' => 'k1'])->assertOk()->assertJsonPath('cobranza.id', $primero);
        $this->assertSame(1, DB::table('cobranzas')->count());
    }

    public function test_nadie_cobra_ni_ve_deudas_de_otra_empresa(): void
    {
        $ajena = $this->deuda(100, 5, $this->cliente('AJENO', '40000009', self::OTRO_RUC), self::OTRO_RUC);
        $propia = $this->deuda(100);
        $this->abrir($this->cajera);
        $this->cobrar($ajena, 10)->assertNotFound();
        $id = $this->cobrar($propia, 10)->json('cobranza.id');

        [, $otro] = $this->empresaConUsuario(self::OTRO_RUC, 'Otra');
        $this->actingAs($otro)->getJson('/api/cuentas-cobrar/cobranzas')->assertJsonPath('total', 0);
        $this->actingAs($otro)->get("/cuentas-cobrar/cobranzas/{$id}/imprimir")->assertNotFound();
    }

    public function test_lo_cobrado_entra_al_arqueo_y_solo_el_efectivo_a_lo_esperado(): void
    {
        $cuenta = $this->deuda(100);
        $id = $this->abrir($this->cajera, 50);
        $this->cobrar($cuenta, 20)->assertCreated();
        $this->cobrar($cuenta, 5.5)->assertCreated();
        $this->cobrar($cuenta, 30, ['forma_pago_id' => 3])->assertCreated();

        $this->actingAs($this->cajera)->getJson('/api/caja/turno-actual')
            ->assertJsonPath('turno.resumen.total', 0) // una cobranza no es una venta
            ->assertJsonPath('turno.resumen.cobranzas', [
                ['id' => 1, 'descripcion' => 'Efectivo', 'efectivo' => true, 'monto' => 25.5, 'operaciones' => 2],
                ['id' => 3, 'descripcion' => 'Yape', 'efectivo' => false, 'monto' => 30, 'operaciones' => 1],
            ])
            ->assertJsonPath('turno.resumen.cobranzas_efectivo', 25.5)
            ->assertJsonPath('turno.resumen.formas.5.credito', true)
            ->assertJsonPath('turno.resumen.efectivo_esperado', 75.5);
        // El efectivo cobrado se puede retirar.
        $this->actingAs($this->cajera)->postJson('/api/caja/movimientos', ['tipo' => 'retiro', 'monto' => 70, 'motivo' => 'Depósito'])->assertCreated();
        $this->actingAs($this->cajera)->postJson('/api/caja/cerrar', ['efectivo_contado' => 5.5])->assertOk()->assertJsonPath('turno.diferencia', 0);
        $this->actingAs($this->cajera)->get("/caja/turnos/{$id}/imprimir")->assertOk()->assertSee('DEUDAS COBRADAS')->assertSee('Deudas cobradas en efectivo');
    }

    public function test_a_ciegas_solo_se_sabe_cuantas_deudas_se_cobraron(): void
    {
        $this->caja->update(['cierre_ciego' => true]);
        $cuenta = $this->deuda(100);
        $id = $this->abrir($this->cajera, 50);
        $this->cobrar($cuenta, 20)->assertCreated();

        $resumen = $this->actingAs($this->cajera)->getJson('/api/caja/turno-actual')->json('turno.resumen');
        $this->assertEqualsCanonicalizing(['ventas', 'cobranzas_cantidad', 'ingresos', 'retiros', 'movimientos'], array_keys($resumen));
        $this->assertSame(1, $resumen['cobranzas_cantidad']);
        $this->actingAs($this->cajera)->get("/caja/turnos/{$id}/imprimir")->assertOk()->assertDontSee('DEUDAS COBRADAS')->assertDontSee('Esperado');
        $this->actingAs($this->admin)->getJson("/api/caja/turnos/{$id}")->assertJsonPath('resumen.cobranzas_efectivo', 20);
    }

    public function test_un_turno_cerrado_antes_de_existir_el_credito_se_ve_y_se_imprime(): void
    {
        $viejo = CajaTurno::create(['ruc' => self::RUC, 'user_id' => $this->cajera->id, 'caja_id' => null, 'estado' => 'cerrado', 'abierto_en' => now(), 'cerrado_en' => now(),
            'monto_apertura' => 10, 'efectivo_esperado' => 40, 'efectivo_contado' => 40, 'diferencia' => 0,
            'resumen' => ['ventas' => 1, 'total' => 30, 'vuelto' => 0, 'efectivo_ventas' => 30, 'efectivo_esperado' => 40, 'ingresos' => 0, 'retiros' => 0,
                'formas' => [['id' => 1, 'descripcion' => 'Efectivo', 'efectivo' => true, 'monto' => 30, 'operaciones' => 1]]]]);
        $this->actingAs($this->admin)->getJson("/api/caja/turnos/{$viejo->id}")->assertOk()->assertJsonPath('efectivo_esperado', 40);
        $this->actingAs($this->admin)->get("/caja/turnos/{$viejo->id}/imprimir")->assertOk()->assertSee('Esperado')->assertDontSee('DEUDAS COBRADAS');
    }

    public function test_solo_quien_administra_cambia_el_limite_de_credito(): void
    {
        $cuerpo = ['numero_documento' => '46779354', 'razon_social' => 'Rosa Quispe', 'limite_credito' => 300];
        $this->actingAs($this->admin)->putJson("/api/clientes/{$this->cliente}", $cuerpo)->assertOk()->assertJsonPath('data.limite_credito', 300);

        $this->actingAs($this->cajera)->putJson("/api/clientes/{$this->cliente}", ['telefono' => '987654321', 'limite_credito' => 9999] + $cuerpo)
            ->assertOk()->assertJsonPath('data.limite_credito', 300)->assertJsonPath('data.telefono', '987654321');
        $this->actingAs($this->cajera)->postJson('/api/clientes', ['numero_documento' => '40000002', 'razon_social' => 'Nuevo', 'limite_credito' => 500])->assertCreated();
        $this->assertNull(DB::table('clientes')->where('numero_documento', '40000002')->value('limite_credito'));

        // Una edición que no menciona el límite lo conserva; vacío lo quita.
        $this->actingAs($this->admin)->putJson("/api/clientes/{$this->cliente}", array_diff_key($cuerpo, ['limite_credito' => 1]))->assertJsonPath('data.limite_credito', 300);
        $this->actingAs($this->admin)->putJson("/api/clientes/{$this->cliente}", ['limite_credito' => -1] + $cuerpo)->assertJsonValidationErrors(['limite_credito']);
        $this->deuda(80);
        $this->actingAs($this->cajera)->getJson('/api/clientes')->assertJsonFragment(['deuda' => 80, 'limite_credito' => 300]);
        $this->actingAs($this->admin)->putJson("/api/clientes/{$this->cliente}", ['limite_credito' => null] + $cuerpo)->assertJsonPath('data.limite_credito', null);
    }
}
