<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/** Reportes y panel filtran por empresa y rango de fechas; `FEMI_VENTA` es texto 'Y-m-d', que ordena igual. */
return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('ventas')) {
            DB::statement('CREATE INDEX IF NOT EXISTS ventas_empresa_fecha_idx ON ventas ("RUCEMPRESA", "FEMI_VENTA")');
        }
    }

    public function down(): void
    {
        DB::statement('DROP INDEX IF EXISTS ventas_empresa_fecha_idx');
    }
};
