<?php

namespace App\Services;

use App\Models\User;
use App\Support\TenantContext;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;

/**
 * Permiso de quien administra para lo que una cajera no puede hacer sola.
 *
 * Quien administra se autoriza a sí mismo; los demás piden el PIN de un administrador, que se
 * digita en la caja. Si falta el PIN responde 422 con `autorizacion` (qué se pide); si está mal,
 * con `pin`. Cada permiso usado queda en `autorizaciones`.
 */
final class Autorizador
{
    private const INTENTOS = 5;
    private const ESPERA_SEGUNDOS = 120;

    /**
     * @param  string[]  $motivos  lo que se pide autorizar, en palabras de la cajera
     * @return int  id de quien autoriza
     */
    public static function exigir(User $user, array $motivos, ?string $pin): int
    {
        if ($user->administraEmpresaActiva()) {
            return $user->id;
        }
        if (blank($pin)) {
            throw ValidationException::withMessages(['autorizacion' => array_values($motivos)]);
        }

        $empresa = app(TenantContext::class)->id();
        $llave = "pin:{$empresa}:{$user->id}";
        if (RateLimiter::tooManyAttempts($llave, self::INTENTOS)) {
            throw ValidationException::withMessages(['pin' => 'Demasiados intentos. Espera '.ceil(RateLimiter::availableIn($llave) / 60).' minuto(s).']);
        }

        $admins = DB::table('empresa_user as eu')->join('users as u', 'u.id', '=', 'eu.user_id')
            ->where('eu.empresa_id', $empresa)->where('eu.rol', 'admin')->where('eu.activo', true)->where('u.activo', true)
            ->whereNotNull('eu.pin')->get(['eu.user_id', 'eu.pin']);
        if ($admins->isEmpty()) {
            throw ValidationException::withMessages(['pin' => 'Ningún administrador tiene PIN. Debe crearlo en Cajas.']);
        }
        $admin = $admins->first(fn ($a) => Hash::check((string) $pin, $a->pin));
        if (! $admin) {
            RateLimiter::hit($llave, self::ESPERA_SEGUNDOS);
            throw ValidationException::withMessages(['pin' => 'PIN incorrecto.']);
        }
        RateLimiter::clear($llave);

        return (int) $admin->user_id;
    }

    public static function registrar(User $user, int $autorizadoPor, string $tipo, string $detalle, ?string $referencia): void
    {
        DB::table('autorizaciones')->insert([
            'ruc' => $user->ruc, 'tipo' => $tipo, 'solicitado_por' => $user->id, 'autorizado_por' => $autorizadoPor,
            'referencia' => $referencia, 'detalle' => mb_substr($detalle, 0, 300), 'created_at' => now(), 'updated_at' => now(),
        ]);
    }
}
