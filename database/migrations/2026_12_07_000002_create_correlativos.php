<?php

use App\Services\CodigoArticulo;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Correlativos por empresa (por ahora: código automático de artículos).
 *
 * Antes el siguiente código era "el mayor número usado + 1", así que un código escrito a mano
 * como "0001999" hacía saltar la numeración a 2000. Ahora cada empresa tiene su contador.
 * Se inicializa con el tramo continuo 1, 2, 3… que ya tiene la empresa (códigos manuales
 * sueltos como 1999 no lo alteran: se saltan cuando el contador llegue a ellos).
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('correlativos')) {
            Schema::create('correlativos', function (Blueprint $table) {
                $table->id();
                $table->string('ruc', 11);
                $table->string('entidad', 30);
                $table->unsignedBigInteger('ultimo')->default(0);
                $table->timestamps();
                $table->unique(['ruc', 'entidad']);
            });
        }

        if (! Schema::hasTable('articulos')) {
            return;
        }

        $ahora = now();
        DB::table('articulos')->whereNotNull('ruc')->distinct()->pluck('ruc')->each(
            fn ($ruc) => DB::table('correlativos')->insertOrIgnore([
                'ruc' => $ruc,
                'entidad' => CodigoArticulo::ENTIDAD,
                'ultimo' => CodigoArticulo::tramoContinuo($ruc),
                'created_at' => $ahora,
                'updated_at' => $ahora,
            ])
        );
    }

    public function down(): void
    {
        Schema::dropIfExists('correlativos');
    }
};
