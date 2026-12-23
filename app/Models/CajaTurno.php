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
        'caja_id', 'cerrado_por', 'cierre_ciego',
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
        'cierre_ciego' => 'boolean',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function caja(): BelongsTo
    {
        return $this->belongsTo(Caja::class);
    }

    public function cerradoPor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'cerrado_por');
    }

    /** Turno abierto del usuario en la empresa (como máximo hay uno). */
    public static function abiertoDe(int $userId, ?string $ruc): ?self
    {
        return self::where('ruc', $ruc)->where('user_id', $userId)->where('estado', self::ABIERTO)->latest('id')->first();
    }
}
