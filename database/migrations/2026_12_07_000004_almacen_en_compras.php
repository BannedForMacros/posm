<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Las compras no guardaban el almacén (solo quedaba en el documento de almacén).
 * Recupera `facturacion.almacen_id` y `sucursal_id` de las compras existentes desde
 * warehouse_document (ingreso por compra) y sucursal_almacen.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('facturacion') || ! Schema::hasColumn('facturacion', 'almacen_id')
            || ! Schema::hasTable('warehouse_document')) {
            return;
        }

        DB::table('facturacion')->whereNull('almacen_id')->pluck('id')->each(function ($id) {
            $almacenId = DB::table('warehouse_document')->where('facturacion_id', $id)->orderBy('id')->value('almacen_id');
            if (! $almacenId) {
                return;
            }
            $sucursalId = Schema::hasTable('sucursal_almacen')
                ? DB::table('sucursal_almacen')->where('almacen_id', $almacenId)->orderBy('id')->value('sucursal_id')
                : null;

            DB::table('facturacion')->where('id', $id)->update([
                'almacen_id' => $almacenId,
                'sucursal_id' => $sucursalId,
            ]);
        });
    }

    public function down(): void
    {
        // Datos recuperados: no se revierten.
    }
};
