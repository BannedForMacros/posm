<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * - El stock guardaba 2 decimales y la venta 4: ocho ventas de 0.125 kg descontaban 1.04 kg.
 * - Los PIN fallidos quedan en `autorizaciones`, sin quien autorice.
 * - `ventas_claves.huella` identifica el contenido del cobro, no solo su total.
 */
return new class extends Migration
{
    private const COLUMNAS = ['inventario' => 'stock', 'inventario_inicial' => 'stock_inicial', 'warehouse_document_detail' => 'cantidad'];

    public function up(): void
    {
        Schema::table('ventas_claves', fn (Blueprint $t) => $t->string('huella', 64)->nullable());
        Schema::table('autorizaciones', fn (Blueprint $t) => $t->unsignedBigInteger('autorizado_por')->nullable()->change());
        $this->precision(14, 4);
    }

    public function down(): void
    {
        $this->precision(12, 2);
        DB::table('autorizaciones')->whereNull('autorizado_por')->delete();
        Schema::table('autorizaciones', fn (Blueprint $t) => $t->unsignedBigInteger('autorizado_por')->nullable(false)->change());
        Schema::table('ventas_claves', fn (Blueprint $t) => $t->dropColumn('huella'));
    }

    private function precision(int $total, int $decimales): void
    {
        if (DB::getDriverName() !== 'pgsql') {
            return;
        }
        foreach (self::COLUMNAS as $tabla => $columna) {
            if (Schema::hasColumn($tabla, $columna)) {
                DB::statement("ALTER TABLE {$tabla} ALTER COLUMN {$columna} TYPE numeric({$total},{$decimales})");
            }
        }
    }
};
