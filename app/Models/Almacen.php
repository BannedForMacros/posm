<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class Almacen extends Model
{
    protected $table = 'almacen';

    protected $fillable = [
        'nombre',
        'ubicacion',
        'estado'
    ];

    public $timestamps = true;

    /**
     * Almacenes activos de la empresa (almacen → sucursal_almacen → sucursal.user_ruc),
     * con la sucursal a la que pertenecen.
     *
     * @return Collection<int, object{id:int, nombre:string, sucursal_id:int, sucursal:string}>
     */
    public static function deEmpresa(?string $ruc): Collection
    {
        return DB::table('almacen as a')
            ->join('sucursal_almacen as sa', 'sa.almacen_id', '=', 'a.id')
            ->join('sucursal as s', 's.id', '=', 'sa.sucursal_id')
            ->where('s.user_ruc', $ruc)
            ->where('a.estado', 1)->where('sa.estado', 1)->where('s.estado', 1)
            ->orderBy('a.nombre')
            ->get(['a.id', 'a.nombre', 's.id as sucursal_id', 's.nombre as sucursal'])
            ->unique('id')
            ->values();
    }

    public function warehouseDocuments()
    {
        return $this->hasMany(WarehouseDocument::class, 'almacen_id');
    }
}
