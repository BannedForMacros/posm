<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Clave que el POS genera por cobro. Si la respuesta se pierde y la cajera reintenta, el servidor
 * devuelve la venta que ya registró en vez de crear otra. Va aparte para no alterar `ventas`,
 * que también usan funciones de la base y el POS de escritorio.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('ventas_claves', function (Blueprint $table) {
            $table->string('ruc', 11);
            $table->string('clave', 40);
            $table->string('cod_documento', 2);
            $table->string('serie', 20);
            $table->string('numero', 20);
            $table->decimal('total', 14, 2);
            $table->decimal('recibido', 14, 2);
            $table->decimal('vuelto', 14, 2);
            $table->timestamp('created_at')->nullable();
            $table->primary(['ruc', 'clave']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('ventas_claves');
    }
};
