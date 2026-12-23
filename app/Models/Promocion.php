<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Collection;

/**
 * Promoción de la empresa. `valor` es el % (porcentaje, por_cantidad) o el precio unitario (precio).
 * Las fechas son texto Y-m-d; `termina` y `dias` en NULL significan "sin fin" y "todos los días".
 */
class Promocion extends Model
{
    public const TIPOS = ['porcentaje', 'precio', 'lleva_paga', 'por_cantidad'];
    public const ALCANCES = ['articulo', 'familia', 'todo'];

    protected $table = 'promociones';

    protected $fillable = [
        'ruc', 'nombre', 'tipo', 'valor', 'lleva', 'paga', 'desde', 'alcance', 'codarticulo', 'codfamilia',
        'inicia', 'termina', 'dias', 'activa',
    ];

    protected $casts = [
        'valor' => 'float',
        'lleva' => 'integer',
        'paga' => 'integer',
        'desde' => 'float',
        'codarticulo' => 'integer',
        'dias' => 'array',
        'activa' => 'boolean',
    ];

    /**
     * Las que se aplican ese día (hoy si no se indica), por id: en empate gana la más antigua.
     *
     * @return Collection<int, array{id:int, nombre:string, tipo:string, valor:?float, lleva:?int, paga:?int, desde:?float, alcance:string, codarticulo:?int, codfamilia:?string}>
     */
    public static function vigentesDe(string $ruc, ?\DateTimeInterface $dia = null): Collection
    {
        $dia ??= now();
        $fecha = $dia->format('Y-m-d');

        return self::where('ruc', $ruc)->where('activa', true)
            ->whereDate('inicia', '<=', $fecha)
            ->where(fn ($q) => $q->whereNull('termina')->orWhereDate('termina', '>=', $fecha))
            ->orderBy('id')->get()
            ->filter(fn (self $p) => ! $p->dias || in_array((int) $dia->format('N'), array_map('intval', $p->dias), true))
            ->map(fn (self $p) => $p->only(['id', 'nombre', 'tipo', 'valor', 'lleva', 'paga', 'desde', 'alcance', 'codarticulo', 'codfamilia']))
            ->values()
            ->toBase();
    }
}
