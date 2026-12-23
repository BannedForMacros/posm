<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/** El último precio vendido de un artículo se consulta en cada cobro. */
return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('ventasdetalle')) {
            DB::statement('CREATE INDEX IF NOT EXISTS ventasdetalle_articulo_idx ON ventasdetalle ("COD_ARTICULO", "RUCEMPRESA")');
        }
    }

    public function down(): void
    {
        DB::statement('DROP INDEX IF EXISTS ventasdetalle_articulo_idx');
    }
};
