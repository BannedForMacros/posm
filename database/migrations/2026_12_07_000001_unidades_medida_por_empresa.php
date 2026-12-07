<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Mantenedor de unidades de medida.
 *
 * - `ruc` NULL  = unidad del sistema (catálogo base, la ven todas las empresas, solo lectura).
 * - `ruc` = RUC = unidad propia de esa empresa (la crea, edita y elimina ella misma).
 * - `estado`: false = desactivada (no aparece al crear artículos).
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('unidadmedida')) {
            return;
        }

        Schema::table('unidadmedida', function (Blueprint $table) {
            if (! Schema::hasColumn('unidadmedida', 'ruc')) {
                $table->string('ruc', 11)->nullable()->index();
            }
            if (! Schema::hasColumn('unidadmedida', 'estado')) {
                $table->boolean('estado')->default(true);
            }
        });
    }

    public function down(): void
    {
        if (! Schema::hasTable('unidadmedida')) {
            return;
        }

        Schema::table('unidadmedida', function (Blueprint $table) {
            if (Schema::hasColumn('unidadmedida', 'ruc')) {
                $table->dropIndex(['ruc']);
                $table->dropColumn('ruc');
            }
            if (Schema::hasColumn('unidadmedida', 'estado')) {
                $table->dropColumn('estado');
            }
        });
    }
};
