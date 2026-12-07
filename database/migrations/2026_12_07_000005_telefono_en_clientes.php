<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Teléfono del cliente para el mantenedor de clientes. */
return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('clientes') && ! Schema::hasColumn('clientes', 'telefono')) {
            Schema::table('clientes', fn (Blueprint $table) => $table->string('telefono', 20)->nullable());
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('clientes') && Schema::hasColumn('clientes', 'telefono')) {
            Schema::table('clientes', fn (Blueprint $table) => $table->dropColumn('telefono'));
        }
    }
};
