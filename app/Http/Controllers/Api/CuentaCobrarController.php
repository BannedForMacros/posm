<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CajaTurno;
use App\Services\CobranzaService;
use App\Support\TenantContext;
use Illuminate\Contracts\View\View;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/** Ventas al crédito por cobrar. Las ve cualquiera de la empresa; para cobrar hace falta turno abierto. */
class CuentaCobrarController extends Controller
{
    private const POR_PAGINA = 20;

    // GET /api/cuentas-cobrar — deudas pendientes por cliente; primero las vencidas.
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $cuentas = DB::table('cuentas_cobrar as c')->leftJoin('clientes as cl', 'cl.id', '=', 'c.cliente_id')
            ->where('c.ruc', $user->ruc)->where('c.estado', 'pendiente')->where('c.saldo', '>', 0)
            ->orderBy('c.vence')->orderBy('c.id')
            ->get(['c.*', 'cl.razon_social', 'cl.numero_documento', 'cl.telefono', 'cl.limite_credito']);

        $clientes = $cuentas->groupBy('cliente_id')->map(function ($grupo) {
            $filas = $grupo->map(fn ($c) => $this->cuenta($c));

            return [
                'id' => (int) $grupo[0]->cliente_id,
                'nombre' => $grupo[0]->razon_social ?? 'Cliente eliminado',
                'documento' => $grupo[0]->numero_documento,
                'telefono' => $grupo[0]->telefono,
                'limite_credito' => $grupo[0]->limite_credito === null ? null : (float) $grupo[0]->limite_credito,
                'deuda' => round($filas->sum('saldo'), 2),
                'vencido' => round($filas->where('dias_vencida', '>', 0)->sum('saldo'), 2),
                'cuentas' => $filas->values(),
            ];
        })->sortBy([
            fn ($a, $b) => ($b['vencido'] > 0) <=> ($a['vencido'] > 0),
            fn ($a, $b) => $a['cuentas'][0]['vence'] <=> $b['cuentas'][0]['vence'],
            fn ($a, $b) => $b['deuda'] <=> $a['deuda'],
        ])->values();

        return response()->json([
            'totales' => [
                'por_cobrar' => round($clientes->sum('deuda'), 2),
                'vencido' => round($clientes->sum('vencido'), 2),
                'clientes' => $clientes->count(),
                'clientes_vencidos' => $clientes->where('vencido', '>', 0)->count(),
            ],
            'clientes' => $clientes,
            'formas_pago' => CobranzaService::formas(),
            'turno_abierto' => (bool) CajaTurno::abiertoDe($user->id, $user->ruc),
        ]);
    }

    // POST /api/cuentas-cobrar/{id}/cobrar  { forma_pago_id, monto, referencia?, clave }
    public function cobrar(Request $request, int $id): JsonResponse
    {
        $user = $request->user();
        abort_unless(DB::table('cuentas_cobrar')->where('ruc', $user->ruc)->where('id', $id)->exists(), 404, 'Deuda no encontrada.');
        $request->merge(['referencia' => trim((string) $request->referencia) ?: null]);
        $datos = $request->validate([
            'forma_pago_id' => 'required|integer',
            'monto' => 'bail|required|numeric|min:0.01|max:9999999|decimal:0,2',
            'referencia' => 'nullable|string|max:50',
            'clave' => 'required|string|max:40',
        ], [
            'forma_pago_id.*' => 'Elige cómo te paga.',
            'monto.required' => 'Escribe cuánto te paga.',
            'monto.numeric' => 'El monto debe ser un número.',
            'monto.min' => 'El monto debe ser mayor que 0.',
            'monto.max' => 'El monto es demasiado grande.',
            'monto.decimal' => 'Usa como máximo 2 decimales.',
            'referencia.max' => 'Máximo 50 caracteres.',
            'clave.*' => 'Falta la clave del cobro. Recarga la página.',
        ]);

        $resultado = CobranzaService::cobrar($user, $id, $datos);
        $cuenta = DB::table('cuentas_cobrar')->where('ruc', $user->ruc)->where('id', $id)->first();

        return response()->json([
            'message' => $resultado['repetida'] ? 'Ese cobro ya estaba registrado' : 'Cobro registrado',
            'cobranza' => $this->cobranza($this->consultaCobranzas($user->ruc)->where('co.id', $resultado['id'])->first()),
            'cuenta' => $this->cuenta($cuenta),
        ], $resultado['repetida'] ? 200 : 201);
    }

    // GET /api/cuentas-cobrar/cobranzas?buscar=&cliente_id=&pagina=
    public function cobranzas(Request $request): JsonResponse
    {
        $datos = $request->validate([
            'buscar' => 'nullable|string|max:100', 'cliente_id' => 'nullable|integer', 'pagina' => 'nullable|integer|min:1',
        ]);
        $consulta = $this->consultaCobranzas($request->user()->ruc)
            ->when($datos['cliente_id'] ?? null, fn ($q, $id) => $q->where('c.cliente_id', $id));
        foreach (array_slice(preg_split('/\s+/u', mb_strtolower(trim($datos['buscar'] ?? '')), -1, PREG_SPLIT_NO_EMPTY), 0, 6) as $palabra) {
            $patron = '%'.addcslashes($palabra, '%_\\').'%';
            $consulta->where(fn ($q) => $q->whereRaw("LOWER(COALESCE(cl.razon_social, '')) LIKE ? ESCAPE '\\'", [$patron])
                ->orWhereRaw("COALESCE(cl.numero_documento, '') LIKE ? ESCAPE '\\'", [$patron])
                ->orWhereRaw("LOWER(c.serie || '-' || c.numero) LIKE ? ESCAPE '\\'", [$patron])
                ->orWhereRaw("LOWER(COALESCE(co.referencia, '')) LIKE ? ESCAPE '\\'", [$patron]));
        }
        $pagina = $consulta->orderByDesc('co.id')->paginate(self::POR_PAGINA, ['*'], 'pagina', $datos['pagina'] ?? 1);

        return response()->json([
            'cobranzas' => collect($pagina->items())->map(fn ($c) => $this->cobranza($c)),
            'pagina' => $pagina->currentPage(),
            'paginas' => $pagina->lastPage(),
            'total' => $pagina->total(),
        ]);
    }

    // GET /cuentas-cobrar/cobranzas/{id}/imprimir — recibo para ticketera
    public function imprimir(Request $request, int $id): View
    {
        $ruc = $request->user()->ruc;
        $fila = $this->consultaCobranzas($ruc)->where('co.id', $id)->first();
        abort_unless((bool) $fila, 404);

        return view('caja.recibo-cobranza', [
            'cobranza' => $this->cobranza($fila),
            'empresa' => app(TenantContext::class)->empresa(),
            'ancho' => (int) DB::table('caja_turnos as t')->join('cajas as ca', 'ca.id', '=', 't.caja_id')
                ->where('t.id', $fila->caja_turno_id)->value('ca.ancho_ticket') === 58 ? 58 : 80,
        ]);
    }

    private function consultaCobranzas(string $ruc)
    {
        return DB::table('cobranzas as co')->join('cuentas_cobrar as c', 'c.id', '=', 'co.cuenta_id')
            ->leftJoin('clientes as cl', 'cl.id', '=', 'c.cliente_id')
            ->leftJoin('users as u', 'u.id', '=', 'co.user_id')
            ->leftJoin('maestroformapago as f', 'f.codformapago', '=', 'co.forma_pago_id')
            ->where('co.ruc', $ruc)->where('c.ruc', $ruc)
            ->select(['co.id', 'co.monto', 'co.referencia', 'co.created_at', 'co.caja_turno_id', 'c.cliente_id', 'c.serie', 'c.numero',
                'c.monto as monto_venta', 'c.saldo', 'cl.razon_social', 'cl.numero_documento', 'u.name as usuario', 'f.descripcion as forma']);
    }

    private function cobranza(object $c): array
    {
        return [
            'id' => (int) $c->id,
            'fecha' => Carbon::parse($c->created_at)->toIso8601String(),
            'cliente_id' => (int) $c->cliente_id,
            'cliente' => $c->razon_social ?? 'Cliente eliminado',
            'documento' => $c->numero_documento,
            'comprobante' => "{$c->serie}-{$c->numero}",
            'forma' => mb_convert_case(mb_strtolower(trim((string) $c->forma)), MB_CASE_TITLE),
            'monto' => (float) $c->monto,
            'referencia' => $c->referencia,
            'usuario' => $c->usuario,
            'monto_venta' => (float) $c->monto_venta,
            'saldo' => (float) $c->saldo, // el de hoy, no el de aquel día
        ];
    }

    private function cuenta(object $c): array
    {
        $vence = substr((string) $c->vence, 0, 10);

        return [
            'id' => (int) $c->id,
            'cliente_id' => (int) $c->cliente_id,
            'cod_documento' => $c->cod_documento,
            'comprobante' => "{$c->serie}-{$c->numero}",
            'emitida' => substr((string) $c->emitida, 0, 10),
            'vence' => $vence,
            // Negativo = días que faltan; 0 = vence hoy.
            'dias_vencida' => (int) Carbon::parse($vence)->diffInDays(today(), false),
            'monto' => (float) $c->monto,
            'saldo' => (float) $c->saldo,
            'estado' => $c->estado,
        ];
    }
}
