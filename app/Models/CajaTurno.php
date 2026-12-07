<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Turno de caja de un usuario en una empresa. Ver App\Services\ArqueoCaja. */
class CajaTurno extends Model
{
    public const ABIERTO = 'abierto';
    public const CERRADO = 'cerrado';

    protected $table = 'caja_turnos';

    protected $fillable = [
        'ruc', 'user_id', 'sucursal_id', 'estado', 'abierto_en', 'monto_apertura', 'cerrado_en',
        'efectivo_esperado', 'efectivo_contado', 'diferencia', 'resumen', 'denominaciones', 'observacion',
    ];

    protected $casts = [
        'abierto_en' => 'datetime',
        'cerrado_en' => 'datetime',
        'monto_apertura' => 'float',
        'efectivo_esperado' => 'float',
        'efectivo_contado' => 'float',
        'diferencia' => 'float',
        'resumen' => 'array',
        'denominaciones' => 'array',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** Turno abierto del usuario en la empresa (como máximo hay uno). */
    public static function abiertoDe(int $userId, ?string $ruc): ?self
    {
        return self::where('ruc', $ruc)->where('user_id', $userId)->where('estado', self::ABIERTO)->latest('id')->first();
    }
}
