<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Empresa;
use App\Models\User;
use App\Support\TenantContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;

/**
 * PIN con el que quien administra autoriza en la caja (ver App\Services\Autorizador).
 * Vive en su membresía: cada empresa tiene el suyo.
 */
class PinController extends Controller
{
    private const INTENTOS = 5;
    private const ESPERA_SEGUNDOS = 300;

    // GET /api/mi-pin
    public function show(Request $request): JsonResponse
    {
        $membresia = $this->membresia($request->user());

        return response()->json(['aplica' => (bool) $membresia, 'tiene_pin' => filled($membresia?->pin)]);
    }

    // PUT /api/mi-pin  { pin, password }
    public function update(Request $request): JsonResponse
    {
        $user = $request->user();
        abort_unless($user->administraEmpresaActiva(), 403, 'Solo quien administra tiene PIN.');
        if (! $this->membresia($user)) {
            throw ValidationException::withMessages(['pin' => 'Entraste como superadministrador y no eres parte de esta empresa: no necesitas PIN.']);
        }
        $datos = $request->validate([
            'pin' => ['bail', 'required', 'string', 'regex:/^\d{4,6}$/D', function ($campo, $pin, $falla) {
                if (self::esObvio($pin)) {
                    $falla('Ese PIN es muy fácil de adivinar. Evita números iguales o seguidos.');
                }
            }],
            'password' => 'required|string',
        ], [
            'pin.required' => 'Escribe el PIN.',
            'pin.string' => 'El PIN debe tener de 4 a 6 números.',
            'pin.regex' => 'El PIN debe tener de 4 a 6 números.',
            'password.*' => 'Escribe la contraseña con la que ingresas.',
        ]);

        $llave = "mi-pin:{$user->id}";
        if (RateLimiter::tooManyAttempts($llave, self::INTENTOS)) {
            throw ValidationException::withMessages(['password' => 'Demasiados intentos. Espera '.ceil(RateLimiter::availableIn($llave) / 60).' minuto(s).']);
        }
        if (! Hash::check($datos['password'], $user->password)) {
            RateLimiter::hit($llave, self::ESPERA_SEGUNDOS);
            throw ValidationException::withMessages(['password' => 'La contraseña no es correcta.']);
        }
        RateLimiter::clear($llave);

        DB::transaction(function () use ($user, $datos) {
            $empresa = app(TenantContext::class)->id();
            Empresa::whereKey($empresa)->lockForUpdate()->first(); // dos administradores no eligen el mismo a la vez
            $otros = DB::table('empresa_user')->where('empresa_id', $empresa)->where('user_id', '!=', $user->id)
                ->where('rol', 'admin')->whereNotNull('pin')->pluck('pin');
            if ($otros->contains(fn ($hash) => Hash::check($datos['pin'], $hash))) {
                // Sin decir que es de otra persona: sería regalarle su PIN.
                throw ValidationException::withMessages(['pin' => 'Ese PIN no está disponible. Elige otro.']);
            }
            DB::table('empresa_user')->where('empresa_id', $empresa)->where('user_id', $user->id)
                ->update(['pin' => Hash::make($datos['pin']), 'updated_at' => now()]);
        });

        return response()->json(['message' => 'PIN guardado', 'aplica' => true, 'tiene_pin' => true]);
    }

    /** 0000, 1234, 4321, 1212, 123123. */
    private static function esObvio(string $pin): bool
    {
        return preg_match('/^(\d{1,3})\1+$/', $pin) === 1
            || str_contains('01234567890', $pin) || str_contains('09876543210', $pin);
    }

    /** Un superadministrador puede entrar a una empresa sin ser parte de ella: ahí no hay dónde guardar un PIN. */
    private function membresia(User $user): ?object
    {
        return DB::table('empresa_user')->where('empresa_id', app(TenantContext::class)->id())->where('user_id', $user->id)
            ->where('rol', 'admin')->where('activo', true)->first(['pin']);
    }
}
