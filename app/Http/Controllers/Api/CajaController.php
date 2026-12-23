<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Caja;
use App\Models\CajaMovimiento;
use App\Models\CajaTurno;
use App\Models\User;
use App\Services\ArqueoCaja;
use Illuminate\Contracts\View\View;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Turnos de caja: abrir, ingresos y retiros, arqueo en vivo, cerrar e historial.
 * Una caja tiene como máximo un turno abierto, y cada cajero también. Las ventas exigen turno.
 *
 * Con "cierre a ciegas", quien no administra nunca recibe lo esperado ni la diferencia: ni en
 * la pantalla ni escondido en la respuesta.
 */
class CajaController extends Controller
{
    // GET /api/caja/turno-actual
    public function actual(Request $request): JsonResponse
    {
        $user = $request->user();
        $turno = CajaTurno::abiertoDe($user->id, $user->ruc);

        return response()->json([
            'turno' => $turno ? $this->formato($turno, ArqueoCaja::resumen($turno), $user) : null,
            'cajas' => $turno ? [] : $this->cajasParaAbrir($user->ruc),
            'denominaciones' => ArqueoCaja::DENOMINACIONES,
            'administra' => $user->administraEmpresaActiva(),
        ]);
    }

    // POST /api/caja/abrir  { caja_id, monto_apertura }
    public function abrir(Request $request): JsonResponse
    {
        $user = $request->user();
        $cajas = Caja::activasDe($user->ruc);
        if (! $request->filled('caja_id') && $cajas->count() === 1) {
            $request->merge(['caja_id' => $cajas->first()->id]);
        }
        $datos = $request->validate([
            'caja_id' => ['required', Rule::in($cajas->pluck('id')->all())],
            'monto_apertura' => 'required|numeric|min:0|max:999999',
        ], [
            'caja_id.required' => 'Elige la caja que vas a abrir.',
            'caja_id.in' => 'Esa caja no está disponible.',
            'monto_apertura.required' => 'Ingresa el monto con el que abres la caja (puede ser 0).',
            'monto_apertura.numeric' => 'El monto debe ser un número.',
            'monto_apertura.min' => 'El monto no puede ser negativo.',
        ]);
        $caja = $cajas->firstWhere('id', (int) $datos['caja_id']);

        try {
            $turno = DB::transaction(function () use ($user, $datos, $caja) {
                // Bloquea al cajero (no dos cajas a la vez) y la caja (no a medio configurar).
                User::whereKey($user->id)->lockForUpdate()->first();
                $caja = Caja::whereKey($caja->id)->lockForUpdate()->first();
                if (! $caja->estado) {
                    throw ValidationException::withMessages(['caja_id' => 'Esa caja no está disponible.']);
                }
                if (CajaTurno::abiertoDe($user->id, $user->ruc)) {
                    throw ValidationException::withMessages(['monto_apertura' => 'Ya tienes un turno abierto. Ciérralo antes de abrir otro.']);
                }
                if ($otro = $caja->turnoAbierto()) {
                    throw ValidationException::withMessages(['caja_id' => $this->mensajeOcupada($caja, $otro)]);
                }

                return CajaTurno::create([
                    'ruc' => $user->ruc,
                    'user_id' => $user->id,
                    'caja_id' => $caja->id,
                    'cierre_ciego' => $caja->cierre_ciego,
                    'sucursal_id' => $caja->almacen()?->sucursal_id,
                    'estado' => CajaTurno::ABIERTO,
                    'abierto_en' => now(),
                    'monto_apertura' => round((float) $datos['monto_apertura'], 2),
                ]);
            });
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['caja_id' => "Alguien acaba de abrir {$caja->nombre}."]);
        }

        return response()->json([
            'message' => 'Turno abierto',
            'turno' => $this->formato($turno, ArqueoCaja::resumen($turno), $user),
        ], 201);
    }

    // POST /api/caja/movimientos  { tipo: ingreso|retiro, monto, motivo }
    public function movimiento(Request $request): JsonResponse
    {
        $user = $request->user();
        $request->merge(['motivo' => trim((string) $request->motivo)]);
        $datos = $request->validate([
            'tipo' => ['required', Rule::in([CajaMovimiento::INGRESO, CajaMovimiento::RETIRO])],
            'monto' => 'required|numeric|min:0.01|max:999999',
            'motivo' => 'required|string|min:3|max:200',
        ], [
            'tipo.*' => 'Indica si el dinero entra o sale.',
            'monto.required' => 'Ingresa el monto.',
            'monto.numeric' => 'El monto debe ser un número.',
            'monto.min' => 'El monto debe ser mayor que 0.',
            'motivo.required' => 'Escribe el motivo.',
            'motivo.min' => 'Escribe un motivo más claro.',
            'motivo.max' => 'Máximo 200 caracteres.',
        ]);

        $turno = DB::transaction(function () use ($user, $datos) {
            $turno = $this->bloquearAbierto(CajaTurno::abiertoDe($user->id, $user->ruc)?->id);
            $monto = round((float) $datos['monto'], 2);
            // A ciegas no se compara: probando montos, el rechazo revelaría cuánto debe haber.
            if ($datos['tipo'] === CajaMovimiento::RETIRO && $this->veEsperado($turno, $user)
                && $monto > ArqueoCaja::resumen($turno)['efectivo_esperado']) {
                throw ValidationException::withMessages(['monto' => 'No hay tanto efectivo en la caja.']);
            }
            CajaMovimiento::create([
                'ruc' => $user->ruc, 'caja_turno_id' => $turno->id, 'user_id' => $user->id,
                'tipo' => $datos['tipo'], 'monto' => $monto, 'motivo' => $datos['motivo'],
            ]);

            return $turno;
        });

        return response()->json([
            'message' => $datos['tipo'] === CajaMovimiento::RETIRO ? 'Retiro registrado' : 'Ingreso registrado',
            'turno' => $this->formato($turno, ArqueoCaja::resumen($turno), $user),
        ], 201);
    }

    /**
     * POST /api/caja/cerrar            → cierra el turno propio
     * POST /api/caja/turnos/{id}/cerrar → quien administra cierra el turno de otra persona
     * { efectivo_contado | denominaciones, observacion }
     */
    public function cerrar(Request $request, $id = null): JsonResponse
    {
        $user = $request->user();
        if ($id === null) {
            $turno = CajaTurno::abiertoDe($user->id, $user->ruc);
        } else {
            $turno = $this->turnoDeEmpresa($id, $user->ruc);
            abort_if($turno && $turno->user_id !== $user->id && ! $user->administraEmpresaActiva(), 403, 'Solo quien administra puede cerrar el turno de otra persona.');
        }
        if (! $turno || $turno->estado !== CajaTurno::ABIERTO) {
            return response()->json(['message' => $id === null ? 'No tienes un turno abierto.' : 'Ese turno ya está cerrado.'], 422);
        }

        $datos = $request->validate([
            'denominaciones' => ['nullable', 'array', function ($campo, $valor, $falla) {
                if (is_array($valor) && array_diff(array_map('strval', array_keys($valor)), array_map('strval', ArqueoCaja::DENOMINACIONES))) {
                    $falla('Hay un billete o moneda que no existe.');
                }
            }],
            'denominaciones.*' => 'nullable|integer|min:0|max:100000',
            'efectivo_contado' => 'nullable|numeric|min:0|max:9999999',
            'observacion' => 'nullable|string|max:500',
        ], [
            'efectivo_contado.min' => 'El efectivo contado no puede ser negativo.',
            'denominaciones.*.integer' => 'Las cantidades deben ser números enteros.',
            'denominaciones.*.min' => 'Las cantidades no pueden ser negativas.',
            'observacion.max' => 'Máximo 500 caracteres.',
        ]);

        $denominaciones = array_filter($datos['denominaciones'] ?? [], fn ($c) => (int) $c > 0);
        // Sin contar no es lo mismo que contar cero: el cero se tiene que decir.
        if ($denominaciones === [] && ! isset($datos['efectivo_contado'])) {
            throw ValidationException::withMessages(['efectivo_contado' => 'Cuenta el efectivo de la caja. Si no hay nada, indica 0.']);
        }
        $contado = $denominaciones !== []
            ? ArqueoCaja::totalDenominaciones($denominaciones)
            : round((float) $datos['efectivo_contado'], 2);
        $observacion = trim((string) ($datos['observacion'] ?? ''));

        $resumen = DB::transaction(function () use ($turno, $contado, $denominaciones, $observacion, $user) {
            $abierto = $this->bloquearAbierto($turno->id);
            $resumen = ArqueoCaja::resumen($abierto);
            $diferencia = round($contado - $resumen['efectivo_esperado'], 2);
            // A ciegas no se le pide explicar una diferencia que no debe conocer.
            if ($diferencia != 0 && $observacion === '' && $this->veEsperado($abierto, $user)) {
                throw ValidationException::withMessages([
                    'observacion' => 'Hay un '.($diferencia < 0 ? 'faltante' : 'sobrante').' de S/ '.number_format(abs($diferencia), 2).'. Explica el motivo.',
                ]);
            }
            $abierto->update([
                'estado' => CajaTurno::CERRADO,
                'cerrado_en' => now(),
                'cerrado_por' => $user->id,
                'efectivo_esperado' => $resumen['efectivo_esperado'],
                'efectivo_contado' => $contado,
                'diferencia' => $diferencia,
                'resumen' => $resumen,
                'denominaciones' => $denominaciones ?: null,
                'observacion' => $observacion ?: null,
            ]);

            return $resumen;
        });

        return response()->json([
            'message' => 'Turno cerrado',
            'turno' => $this->formato($turno->fresh(), $resumen, $user),
        ]);
    }

    // GET /api/caja/turnos — historial de la empresa (últimos 200).
    public function index(Request $request): JsonResponse
    {
        $turnos = CajaTurno::with(['user:id,name', 'caja', 'cerradoPor:id,name'])->where('ruc', $request->user()->ruc)
            ->orderByDesc('id')->limit(200)->get();

        return response()->json($turnos->map(fn (CajaTurno $t) => $this->formato($t, $this->resumenDe($t), $request->user()))->values());
    }

    // GET /api/caja/turnos/{id}
    public function show(Request $request, $id): JsonResponse
    {
        $turno = $this->turnoDeEmpresa($id, $request->user()->ruc);
        if (! $turno) {
            return response()->json(['message' => 'Turno no encontrado.'], 404);
        }

        return response()->json($this->formato($turno, $this->resumenDe($turno), $request->user()));
    }

    // GET /caja/turnos/{id}/imprimir — reporte para ticketera de 80 o 58 mm
    public function imprimir(Request $request, $id): View
    {
        $turno = $this->turnoDeEmpresa($id, $request->user()->ruc);
        abort_unless((bool) $turno, 404);

        return view('caja.reporte-turno', [
            'turno' => $this->formato($turno, $this->resumenDe($turno), $request->user()),
            'empresa' => app(\App\Support\TenantContext::class)->empresa(),
            'ancho' => $turno->caja?->ancho_ticket === 58 ? 58 : 80,
        ]);
    }

    /** Cajas activas con quién las tiene y con cuánto cerró el turno anterior. */
    public static function cajasParaAbrir(string $ruc): array
    {
        return Caja::activasDe($ruc)->map(function (Caja $c) {
            $abierto = $c->turnoAbierto();
            $ultimo = CajaTurno::with('user:id,name')->where('caja_id', $c->id)->where('estado', CajaTurno::CERRADO)->latest('id')->first();

            return [
                'id' => $c->id,
                'nombre' => $c->nombre,
                'fondo_sugerido' => $c->fondo_sugerido,
                'ocupada_por' => $abierto?->user?->name,
                'ocupada_desde' => $abierto?->abierto_en?->toIso8601String(),
                'ultimo_cierre' => $ultimo ? [
                    'contado' => $ultimo->efectivo_contado,
                    'cajero' => $ultimo->user?->name,
                    'cerrado_en' => $ultimo->cerrado_en?->toIso8601String(),
                ] : null,
            ];
        })->values()->all();
    }

    private function mensajeOcupada(Caja $caja, CajaTurno $turno): string
    {
        return "{$caja->nombre} la tiene abierta {$turno->user?->name} desde las {$turno->abierto_en->format('H:i')} del {$turno->abierto_en->format('d/m')}. Ese turno debe cerrarse primero.";
    }

    private function turnoDeEmpresa($id, string $ruc): ?CajaTurno
    {
        return ctype_digit((string) $id)
            ? CajaTurno::with(['user:id,name', 'caja', 'cerradoPor:id,name'])->where('ruc', $ruc)->find((int) $id)
            : null;
    }

    /** Bloquea el turno: una venta o un retiro simultáneo no puede colarse durante el cierre. */
    private function bloquearAbierto(?int $id): CajaTurno
    {
        $turno = $id ? CajaTurno::whereKey($id)->where('estado', CajaTurno::ABIERTO)->lockForUpdate()->first() : null;
        if (! $turno) {
            throw ValidationException::withMessages(['turno' => 'No tienes un turno abierto.']);
        }

        return $turno;
    }

    private function resumenDe(CajaTurno $t): array
    {
        return $t->estado === CajaTurno::CERRADO ? ($t->resumen ?? []) : ArqueoCaja::resumen($t);
    }

    private function veEsperado(CajaTurno $t, User $user): bool
    {
        return ! $t->cierre_ciego || $user->administraEmpresaActiva();
    }

    private function formato(CajaTurno $t, array $resumen, User $user): array
    {
        $ve = $this->veEsperado($t, $user);

        return [
            'id' => $t->id,
            'estado' => $t->estado,
            'caja' => $t->caja ? ['id' => $t->caja->id, 'nombre' => $t->caja->nombre] : null,
            'cajero' => $t->user?->name,
            'cerrado_por' => $t->cerrado_por && $t->cerrado_por !== $t->user_id ? $t->cerradoPor?->name : null,
            'es_mio' => $t->user_id === $user->id,
            'abierto_en' => $t->abierto_en?->toIso8601String(),
            'cerrado_en' => $t->cerrado_en?->toIso8601String(),
            'monto_apertura' => $t->monto_apertura,
            'a_ciegas' => ! $ve,
            'efectivo_esperado' => $ve ? ($t->efectivo_esperado ?? ($resumen['efectivo_esperado'] ?? null)) : null,
            'efectivo_contado' => $t->efectivo_contado,
            'diferencia' => $ve ? $t->diferencia : null,
            'denominaciones' => $t->denominaciones,
            'observacion' => $t->observacion,
            // A ciegas solo viajan cuántas ventas y cobranzas hubo y los movimientos que registró la propia caja.
            'resumen' => $ve ? $resumen : array_intersect_key($resumen, array_flip(['ventas', 'cobranzas_cantidad', 'ingresos', 'retiros', 'movimientos'])),
        ];
    }
}
