<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * `ventasdetalle` y `ventaformapago` se unían a `ventas` solo por tipo, serie y número. Dos
 * empresas pueden tener la misma B001-15, y el arqueo de una sumaba los pagos de la otra.
 * Las filas que no se pueden atribuir con certeza quedan en NULL y se leen como antes.
 */
return new class extends Migration
{
    private const TABLAS = ['ventasdetalle' => 'NUME_VENTA', 'ventaformapago' => 'NUME_VENTAS'];

    public function up(): void
    {
        foreach (self::TABLAS as $tabla => $numero) {
            // En los tests estas tablas se crean después de migrar, ya con la columna.
            if (! Schema::hasTable($tabla) || Schema::hasColumn($tabla, 'RUCEMPRESA')) {
                continue;
            }
            Schema::table($tabla, fn (Blueprint $t) => $t->string('RUCEMPRESA', 11)->nullable());

            // 1) El comprobante existe en una sola empresa.
            DB::statement(<<<SQL
                UPDATE {$tabla} d SET "RUCEMPRESA" = v.ruc
                FROM (SELECT "COD_DOCUMENTO", "SERI_VENTA", "NUME_VENTA", MIN("RUCEMPRESA") AS ruc
                      FROM ventas GROUP BY 1, 2, 3 HAVING COUNT(*) = 1) v
                WHERE v."COD_DOCUMENTO" = d."COD_DOCUMENTO" AND v."SERI_VENTA" = d."SERI_VENTA" AND v."NUME_VENTA" = d."{$numero}"
            SQL);

            if (DB::getDriverName() === 'pgsql') {
                // 2) Está en varias: se distingue por el segundo exacto en que se grabó, si es único.
                DB::statement(<<<SQL
                    UPDATE {$tabla} d SET "RUCEMPRESA" = v.ruc
                    FROM (SELECT "COD_DOCUMENTO", "SERI_VENTA", "NUME_VENTA", to_char(fec_crea, 'YYYY-MM-DD HH24:MI:SS') AS creado, MIN("RUCEMPRESA") AS ruc
                          FROM ventas WHERE fec_crea IS NOT NULL GROUP BY 1, 2, 3, 4 HAVING COUNT(*) = 1) v
                    WHERE d."RUCEMPRESA" IS NULL AND v.creado = d."FEC_CREA"
                      AND v."COD_DOCUMENTO" = d."COD_DOCUMENTO" AND v."SERI_VENTA" = d."SERI_VENTA" AND v."NUME_VENTA" = d."{$numero}"
                SQL);
            }
            DB::statement("CREATE INDEX IF NOT EXISTS {$tabla}_comprobante_idx ON {$tabla} (\"RUCEMPRESA\", \"COD_DOCUMENTO\", \"SERI_VENTA\", \"{$numero}\")");
        }
    }

    public function down(): void
    {
        foreach (array_keys(self::TABLAS) as $tabla) {
            if (Schema::hasTable($tabla) && Schema::hasColumn($tabla, 'RUCEMPRESA')) {
                DB::statement("DROP INDEX IF EXISTS {$tabla}_comprobante_idx");
                Schema::table($tabla, fn (Blueprint $t) => $t->dropColumn('RUCEMPRESA'));
            }
        }
    }
};
