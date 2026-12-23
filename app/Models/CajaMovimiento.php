<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Ingreso o retiro de efectivo durante un turno (pago a proveedor, sencillo, depósito). */
class CajaMovimiento extends Model
{
    public const INGRESO = 'ingreso';
    public const RETIRO = 'retiro';

    protected $table = 'caja_movimientos';

    protected $fillable = ['ruc', 'caja_turno_id', 'user_id', 'tipo', 'monto', 'motivo'];

    protected $casts = ['monto' => 'float'];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
