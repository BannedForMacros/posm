<?php

namespace App\Services;

use App\Models\CajaTurno;
use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Cobro de ventas al crédito. El dinero entra al turno abierto de quien cobra (ver ArqueoCaja).
 * Orden de bloqueo: primero el turno y después la cuenta, igual que ventas, anulaciones y cierre.
 */
final class CobranzaService
{
    /** Formas con las que se puede cobrar una deuda: las activas, menos el propio crédito. */
    public static function formas(): Collection
    {
        return DB::table('maestroformapago')
            ->where(fn ($q) => $q->whereNull('estado')->orWhere('estado', true))
            ->where(fn ($q) => $q->whereNull('tipocredito')->orWhere('tipocredito', false))
            ->orderBy('codformapago')->get(['codformapago', 'descripcion'])
            ->map(fn ($f) => [
                'id' => (int) $f->codformapago,
                'descripcion' => mb_convert_case(mb_strtolower(trim($f->descripcion)), MB_CASE_TITLE),
                'efectivo' => mb_strtoupper(trim($f->descripcion)) === 'EFECTIVO',
            ])->values();
    }

    /**
     * @param  array{forma_pago_id:int, monto:float, referencia:?string, clave:string}  $datos
     * @return array{id:int, repetida:bool}
     */
    public static function cobrar(User $user, int $cuentaId, array $datos): array
    {
        $ruc = $user->ruc;
        $monto = round((float) $datos['monto'], 2);

        // Reintento de un cobro cuya respuesta se perdió, aunque el turno ya se haya cerrado.
        if ($previa = self::deClave($user, $cuentaId, $datos)) {
            return ['id' => $previa, 'repetida' => true];
        }
        if (! self::formas()->contains('id', (int) $datos['forma_pago_id'])) {
            throw ValidationException::withMessages(['forma_pago_id' => 'Elige cómo te paga: una deuda no se cobra con crédito.']);
        }

        try {
            return DB::transaction(function () use ($user, $ruc, $cuentaId, $datos, $monto) {
                $turnoId = CajaTurno::abiertoDe($user->id, $ruc)?->id;
                if (! $turnoId || ! CajaTurno::whereKey($turnoId)->where('estado', CajaTurno::ABIERTO)->lockForUpdate()->exists()) {
                    throw ValidationException::withMessages(['turno' => 'Abre tu turno de caja antes de cobrar.']);
                }
                // El doble toque espera en el turno: al llegar aquí el primero ya terminó.
                if ($previa = self::deClave($user, $cuentaId, $datos)) {
                    return ['id' => $previa, 'repetida' => true];
                }

                $cuenta = DB::table('cuentas_cobrar')->where('ruc', $ruc)->where('id', $cuentaId)->lockForUpdate()->first();
                if (! $cuenta || $cuenta->estado === 'anulada') {
                    throw ValidationException::withMessages(['cuenta' => 'Esa deuda ya no existe: la venta se anuló o se devolvió.']);
                }
                $saldo = round((float) $cuenta->saldo, 2);
                if ($cuenta->estado !== 'pendiente' || $saldo <= 0) {
                    throw ValidationException::withMessages(['cuenta' => 'Esa deuda ya está pagada.']);
                }
                if ($monto > $saldo) {
                    throw ValidationException::withMessages(['monto' => 'Solo debe S/ '.number_format($saldo, 2).'.']);
                }

                $nuevo = round($saldo - $monto, 2);
                DB::table('cuentas_cobrar')->where('id', $cuenta->id)
                    ->update(['saldo' => $nuevo, 'estado' => $nuevo <= 0 ? 'pagada' : 'pendiente', 'updated_at' => now()]);

                return ['repetida' => false, 'id' => DB::table('cobranzas')->insertGetId([
                    'ruc' => $ruc, 'cuenta_id' => $cuenta->id, 'caja_turno_id' => $turnoId, 'user_id' => $user->id,
                    'forma_pago_id' => (int) $datos['forma_pago_id'], 'monto' => $monto, 'referencia' => $datos['referencia'] ?? null,
                    'clave' => $datos['clave'], 'created_at' => now(), 'updated_at' => now(),
                ])];
            }, 3);
        } catch (UniqueConstraintViolationException $e) {
            // Este envío se deshizo entero; manda el primero.
            $previa = self::deClave($user, $cuentaId, $datos) ?? throw $e;

            return ['id' => $previa, 'repetida' => true];
        }
    }

    /** Cobranza ya registrada con esa clave. Con otros datos no es un reintento. */
    private static function deClave(User $user, int $cuentaId, array $datos): ?int
    {
        $c = DB::table('cobranzas')->where('ruc', $user->ruc)->where('clave', $datos['clave'])->first();
        if ($c && ((int) $c->cuenta_id !== $cuentaId || (int) $c->user_id !== $user->id
            || abs((float) $c->monto - (float) $datos['monto']) >= 0.01 || (int) $c->forma_pago_id !== (int) $datos['forma_pago_id'])) {
            throw ValidationException::withMessages(['clave' => 'Tu cobro anterior de S/ '.number_format((float) $c->monto, 2).' sí quedó registrado. Revisa la deuda antes de cobrar de nuevo.']);
        }

        return $c?->id;
    }
}
