<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Datos del establecimiento que usa la facturación electrónica:
 * - `cod_establecimiento`: código de 4 dígitos que SUNAT asigna al local ("0000" = domicilio fiscal).
 * - `ubigeo` (INEI, 6 dígitos) + departamento / provincia / distrito.
 * La sucursal más antigua de cada empresa queda como "0000"; las demás se completan en el módulo.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('sucursal')) {
            return;
        }

        Schema::table('sucursal', function (Blueprint $table) {
            if (! Schema::hasColumn('sucursal', 'cod_establecimiento')) {
                $table->string('cod_establecimiento', 4)->nullable();
            }
            if (! Schema::hasColumn('sucursal', 'ubigeo')) {
                $table->string('ubigeo', 6)->nullable();
                $table->string('departamento', 100)->nullable();
                $table->string('provincia', 100)->nullable();
                $table->string('distrito', 100)->nullable();
            }
        });

        $primeras = DB::table('sucursal')->whereNotNull('user_ruc')
            ->selectRaw('MIN(id) as id')->groupBy('user_ruc')->pluck('id');
        DB::table('sucursal')->whereIn('id', $primeras)->whereNull('cod_establecimiento')
            ->update(['cod_establecimiento' => '0000']);
    }

    public function down(): void
    {
        if (! Schema::hasTable('sucursal')) {
            return;
        }

        Schema::table('sucursal', function (Blueprint $table) {
            foreach (['cod_establecimiento', 'ubigeo', 'departamento', 'provincia', 'distrito'] as $columna) {
                if (Schema::hasColumn('sucursal', $columna)) {
                    $table->dropColumn($columna);
                }
            }
        });
    }
};
