<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Cajas físicas configurables, ingresos/retiros de efectivo y un solo turno abierto por caja.
 * En `cajas`, un dato en NULL significa "automático" (el primero activo de la empresa).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('cajas', function (Blueprint $table) {
            $table->id();
            $table->string('ruc', 11);
            $table->string('nombre', 60);
            $table->unsignedBigInteger('almacen_id')->nullable();
            $table->unsignedBigInteger('lista_precios_id')->nullable();
            $table->string('serie_boleta', 4)->nullable();
            $table->string('serie_factura', 4)->nullable();
            $table->string('serie_ticket', 4)->nullable();
            $table->string('comprobante_defecto', 2)->default('03');
            $table->decimal('fondo_sugerido', 14, 2)->nullable();
            $table->boolean('cierre_ciego')->default(false);
            $table->boolean('vender_sin_stock')->default(false);
            $table->boolean('estado')->default(true);
            $table->timestamps();
            $table->unique(['ruc', 'nombre']);
        });

        Schema::table('caja_turnos', function (Blueprint $table) {
            $table->unsignedBigInteger('caja_id')->nullable();
            $table->unsignedBigInteger('cerrado_por')->nullable();
            $table->index(['caja_id', 'estado']);
        });

        Schema::create('caja_movimientos', function (Blueprint $table) {
            $table->id();
            $table->string('ruc', 11);
            $table->foreignId('caja_turno_id')->constrained('caja_turnos')->cascadeOnDelete();
            $table->unsignedBigInteger('user_id');
            $table->string('tipo', 10); // ingreso | retiro
            $table->decimal('monto', 14, 2);
            $table->string('motivo', 200);
            $table->timestamps();
        });

        // Dos personas no pueden abrir la misma caja a la vez, ni en la misma milésima.
        if (in_array(DB::getDriverName(), ['pgsql', 'sqlite'], true)) {
            DB::statement("CREATE UNIQUE INDEX caja_turnos_un_abierto_por_caja ON caja_turnos (caja_id) WHERE estado = 'abierto' AND caja_id IS NOT NULL");
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('caja_movimientos');
        if (in_array(DB::getDriverName(), ['pgsql', 'sqlite'], true)) {
            DB::statement('DROP INDEX IF EXISTS caja_turnos_un_abierto_por_caja');
        }
        Schema::table('caja_turnos', function (Blueprint $table) {
            $table->dropIndex(['caja_id', 'estado']);
            $table->dropColumn(['caja_id', 'cerrado_por']);
        });
        Schema::dropIfExists('cajas');
    }
};
