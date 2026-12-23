<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * - El turno recuerda si se abrió a ciegas: cambiar la caja después no revela turnos pasados.
 * - Un cajero tiene un solo turno abierto, aunque abra dos cajas en el mismo instante.
 * - Una sola fila de inventario por artículo y almacén: con dos, cada venta descontaba doble.
 *
 * Si ya hay datos repetidos se detiene y lo dice; cuál es el bueno lo decide una persona.
 */
return new class extends Migration
{
    public function up(): void
    {
        $this->exigirSinRepetidos('turnos abiertos del mismo cajero', DB::table('caja_turnos')->where('estado', 'abierto')
            ->select('ruc', 'user_id')->groupBy('ruc', 'user_id')->havingRaw('COUNT(*) > 1')->get());
        if ($conInventario = Schema::hasTable('inventario')) { // en los tests se crea después
            $this->exigirSinRepetidos('filas de inventario del mismo artículo y almacén', DB::table('inventario')
                ->select('ruc', 'almacen_id', 'cod_articulo')->groupBy('ruc', 'almacen_id', 'cod_articulo')->havingRaw('COUNT(*) > 1')->get());
        }

        Schema::table('caja_turnos', fn (Blueprint $t) => $t->boolean('cierre_ciego')->default(false));
        if (in_array(DB::getDriverName(), ['pgsql', 'sqlite'], true)) {
            DB::statement("CREATE UNIQUE INDEX caja_turnos_un_abierto_por_cajero ON caja_turnos (ruc, user_id) WHERE estado = 'abierto'");
        }
        if ($conInventario) {
            Schema::table('inventario', fn (Blueprint $t) => $t->unique(['ruc', 'almacen_id', 'cod_articulo'], 'inventario_articulo_almacen_unique'));
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('inventario')) {
            Schema::table('inventario', fn (Blueprint $t) => $t->dropUnique('inventario_articulo_almacen_unique'));
        }
        DB::statement('DROP INDEX IF EXISTS caja_turnos_un_abierto_por_cajero');
        Schema::table('caja_turnos', fn (Blueprint $t) => $t->dropColumn('cierre_ciego'));
    }

    private function exigirSinRepetidos(string $que, $filas): void
    {
        if ($filas->isNotEmpty()) {
            throw new RuntimeException("Hay {$filas->count()} casos de {$que}. Corrígelos antes de migrar: ".$filas->take(10)->toJson());
        }
    }
};
