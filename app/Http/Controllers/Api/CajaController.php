<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CajaTurno;
use App\Services\ArqueoCaja;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Caja: abrir turno, arqueo en vivo, cerrar turno (con conteo de efectivo) e historial.
 * Cada cajero tiene como máximo un turno abierto por empresa; las ventas exigen turno abierto.
 */
class CajaController extends Controller
{
    // GET /api/caja/turno-actual
    public function actual(Request $request): JsonResponse
    {
        $turno = CajaTurno::abiertoDe($request->user()->id, $request->user()->ruc);

        return response()->json([
            'turno' => $turno ? $this->formato($turno, ArqueoCaja::resumen($turno)) : null,
            'denominaciones' => ArqueoCaja::DENOMINACIONES,
        ]);
    }

    // POST /api/caja/abrir  { monto_apertura }
    public function abrir(Request $request): JsonResponse
    {
        $user = $request->user();
        $datos = $request->validate([
            'monto_apertura' => 'required|numeric|min:0|max:999999',
        ], [
            'monto_apertura.required' => 'Ingresa el monto con el que abres la caja (puede ser 0).',
            'monto_apertura.numeric' => 'El monto debe ser un número.',
            'monto_apertura.min' => 'El monto no puede ser negativo.',
        ]);

        $turno = DB::transaction(function () use ($user, $datos) {
            // Bloquea los turnos del usuario para que dos pestañas no abran dos turnos.
            CajaTurno::where('ruc', $user->ruc)->where('user_id', $user->id)->lockForUpdate()->get();
            if (CajaTurno::abiertoDe($user->id, $user->ruc)) {
                throw ValidationException::withMessages(['monto_apertura' => 'Ya tienes un turno abierto. Ciérralo antes de abrir otro.']);
            }

            return CajaTurno::create([
                'ruc' => $user->ruc,
                'user_id' => $user->id,
                'estado' => CajaTurno::ABIERTO,
                'abierto_en' => now(),
                'monto_apertura' => round((float) $datos['monto_apertura'], 2),
            ]);
        });

        return response()->json([
            'message' => 'Turno abierto',
            'turno' => $this->formato($turno, ArqueoCaja::resumen($turno)),
        ], 201);
    }

    // POST /api/caja/cerrar  { efectivo_contado | denominaciones, observacion }
    public function cerrar(Request $request): JsonResponse
    {
        $user = $request->user();
        $turno = CajaTurno::abiertoDe($user->id, $user->ruc);
        if (! $turno) {
            return response()->json(['message' => 'No tienes un turno abierto.'], 422);
        }

        $datos = $request->validate([
            'denominaciones' => 'nullable|array',
            'denominaciones.*' => 'nullable|integer|min:0|max:100000',
            'efectivo_contado' => 'required_without:denominaciones|nullable|numeric|min:0|max:9999999',
            'observacion' => 'nullable|string|max:500',
        ], [
            'efectivo_contado.required_without' => 'Ingresa el efectivo contado en caja.',
            'efectivo_contado.min' => 'El efectivo contado no puede ser negativo.',
            'denominaciones.*.integer' => 'Las cantidades deben ser números enteros.',
            'denominaciones.*.min' => 'Las cantidades no pueden ser negativas.',
            'observacion.max' => 'Máximo 500 caracteres.',
        ]);

        $denominaciones = array_filter($datos['denominaciones'] ?? [], fn ($c) => (int) $c > 0);
        $contado = $denominaciones !== []
            ? ArqueoCaja::totalDenominaciones($denominaciones)
            : round((float) ($datos['efectivo_contado'] ?? 0), 2);

        $resumen = ArqueoCaja::resumen($turno);
        $diferencia = round($contado - $resumen['efectivo_esperado'], 2);
        $observacion = trim((string) ($datos['observacion'] ?? ''));
        if ($diferencia != 0 && $observacion === '') {
            throw ValidationException::withMessages([
                'observacion' => 'Hay un '.($diferencia < 0 ? 'faltante' : 'sobrante').' de S/ '.number_format(abs($diferencia), 2).'. Explica el motivo.',
            ]);
        }

        $turno->update([
            'estado' => CajaTurno::CERRADO,
            'cerrado_en' => now(),
            'efectivo_esperado' => $resumen['efectivo_esperado'],
            'efectivo_contado' => $contado,
            'diferencia' => $diferencia,
            'resumen' => $resumen,
            'denominaciones' => $denominaciones ?: null,
            'observacion' => $observacion ?: null,
        ]);

        return response()->json([
            'message' => 'Turno cerrado',
            'turno' => $this->formato($turno->fresh('user'), $resumen),
        ]);
    }

    // GET /api/caja/turnos — historial de la empresa (últimos 200).
    public function index(Request $request): JsonResponse
    {
        $turnos = CajaTurno::with('user:id,name')->where('ruc', $request->user()->ruc)
            ->orderByDesc('id')->limit(200)->get();

        return response()->json($turnos->map(fn (CajaTurno $t) => $this->formato(
            $t,
            $t->estado === CajaTurno::CERRADO ? ($t->resumen ?? []) : ArqueoCaja::resumen($t)
        ))->values());
    }

    // GET /api/caja/turnos/{id}
    public function show(Request $request, $id): JsonResponse
    {
        $turno = ctype_digit((string) $id)
            ? CajaTurno::with('user:id,name')->where('ruc', $request->user()->ruc)->find((int) $id)
            : null;
        if (! $turno) {
            return response()->json(['message' => 'Turno no encontrado.'], 404);
        }

        return response()->json($this->formato(
            $turno,
            $turno->estado === CajaTurno::CERRADO ? ($turno->resumen ?? []) : ArqueoCaja::resumen($turno)
        ));
    }

    private function formato(CajaTurno $t, array $resumen): array
    {
        return [
            'id' => $t->id,
            'estado' => $t->estado,
            'cajero' => $t->user?->name,
            'abierto_en' => $t->abierto_en?->toIso8601String(),
            'cerrado_en' => $t->cerrado_en?->toIso8601String(),
            'monto_apertura' => $t->monto_apertura,
            'efectivo_esperado' => $t->efectivo_esperado ?? ($resumen['efectivo_esperado'] ?? null),
            'efectivo_contado' => $t->efectivo_contado,
            'diferencia' => $t->diferencia,
            'denominaciones' => $t->denominaciones,
            'observacion' => $t->observacion,
            'resumen' => $resumen,
        ];
    }
}
