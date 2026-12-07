<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Turnos de caja: apertura (monto inicial), arqueo y cierre.
 * Cada venta guarda el id del turno en ventas.cierre_caja; el cierre congela el resumen
 * (ventas por forma de pago, efectivo esperado, contado y diferencia).
 */
return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('caja_turnos')) {
            return;
        }

        Schema::create('caja_turnos', function (Blueprint $table) {
            $table->id();
            $table->string('ruc', 11);
            $table->unsignedBigInteger('user_id');
            $table->unsignedBigInteger('sucursal_id')->nullable();
            $table->string('estado', 10)->default('abierto'); // abierto | cerrado
            $table->timestamp('abierto_en');
            $table->decimal('monto_apertura', 14, 2)->default(0);
            $table->timestamp('cerrado_en')->nullable();
            $table->decimal('efectivo_esperado', 14, 2)->nullable();
            $table->decimal('efectivo_contado', 14, 2)->nullable();
            $table->decimal('diferencia', 14, 2)->nullable();
            $table->json('resumen')->nullable();
            $table->json('denominaciones')->nullable();
            $table->text('observacion')->nullable();
            $table->timestamps();
            $table->index(['ruc', 'user_id', 'estado']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('caja_turnos');
    }
};
