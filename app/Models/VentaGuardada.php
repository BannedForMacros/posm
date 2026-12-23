<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Carrito guardado: una venta en espera o una cotización con vigencia. */
class VentaGuardada extends Model
{
    public const ESPERA = 'espera';
    public const COTIZACION = 'cotizacion';
    public const ABIERTA = 'abierta';
    public const USADA = 'usada';
    public const DESCARTADA = 'descartada';

    protected $table = 'ventas_guardadas';

    protected $fillable = ['ruc', 'tipo', 'numero', 'nombre', 'contenido', 'total', 'vence', 'estado', 'venta', 'user_id', 'caja_id'];

    protected $casts = ['contenido' => 'array', 'total' => 'float', 'vence' => 'date'];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function vencida(): bool
    {
        return $this->vence !== null && $this->vence->lt(today());
    }

    /** Lo ofrecido al cliente se respeta mientras la cotización esté abierta y vigente. */
    public function obliga(): bool
    {
        return $this->tipo === self::COTIZACION && $this->estado === self::ABIERTA && ! $this->vencida();
    }
}
