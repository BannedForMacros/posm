<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Kardex completo:
 * - `warehouse_document.referencia`: de qué comprobante viene cada movimiento ("Factura F001-25", "Boleta B001-3").
 * - Las compras guardaban 2 decimales y el stock 4.
 * - Una compra eliminada ya no impide registrar otra con el mismo número.
 */
return new class extends Migration
{
    private const OPERACIONES = [
        ['Devolución a proveedor', 'SALIDA', '06'], ['Corrección de compra', 'ENTRADA', '99'], ['Corrección de compra', 'SALIDA', '99'],
        ['Compra eliminada', 'SALIDA', '99'], ['Compra eliminada', 'ENTRADA', '99'],
    ];

    public function up(): void
    {
        if (Schema::hasTable('warehouse_document')) {
            if (! Schema::hasColumn('warehouse_document', 'referencia')) {
                Schema::table('warehouse_document', fn (Blueprint $t) => $t->string('referencia', 120)->nullable());
            }
            Schema::table('warehouse_document', function (Blueprint $t) {
                $t->index(['ruc', 'almacen_id', 'fecha'], 'warehouse_document_ruc_almacen_idx');
                $t->index('facturacion_id', 'warehouse_document_compra_idx');
            });
            Schema::table('warehouse_document_detail', function (Blueprint $t) {
                $t->index('cod_articulo', 'warehouse_detail_articulo_idx');
                $t->index('warehouse_document_id', 'warehouse_detail_documento_idx');
            });
            $this->referenciasAnteriores();
        }
        if (Schema::hasTable('operacion')) {
            foreach (self::OPERACIONES as [$descripcion, $tipo, $sunat]) {
                DB::table('operacion')->where('descripcion', $descripcion)->where('tipo_movimiento', $tipo)->exists() || DB::table('operacion')->insert([
                    'descripcion' => $descripcion, 'tipo_movimiento' => $tipo, 'cod_sunat' => $sunat, 'estado' => 1, 'created_at' => now(), 'updated_at' => now(),
                ]);
            }
        }
        if (DB::getDriverName() === 'pgsql' && Schema::hasTable('facturacion')) {
            DB::statement('ALTER TABLE detallefacturacion ALTER COLUMN cantidad TYPE numeric(14,4)');
            DB::statement('ALTER TABLE facturacion DROP CONSTRAINT IF EXISTS uq_facturacion');
            DB::statement('CREATE UNIQUE INDEX IF NOT EXISTS uq_facturacion_vigente ON facturacion (tipo_documento, num_serie, num_documento, cod_proveedor) WHERE estado = 1');
        }
    }

    public function down(): void
    {
        if (DB::getDriverName() === 'pgsql' && Schema::hasTable('facturacion')) {
            DB::statement('DROP INDEX IF EXISTS uq_facturacion_vigente');
            // Si ya se volvió a registrar una compra eliminada, la regla antigua no puede regresar.
            $repetidas = DB::table('facturacion')->select('num_serie')->groupBy('tipo_documento', 'num_serie', 'num_documento', 'cod_proveedor')->havingRaw('COUNT(*) > 1')->exists();
            $repetidas || DB::statement('ALTER TABLE facturacion ADD CONSTRAINT uq_facturacion UNIQUE (tipo_documento, num_serie, num_documento, cod_proveedor)');
            DB::statement('ALTER TABLE detallefacturacion ALTER COLUMN cantidad TYPE numeric(10,2)');
        }
        if (Schema::hasTable('warehouse_document')) {
            Schema::table('warehouse_document_detail', function (Blueprint $t) {
                $t->dropIndex('warehouse_detail_articulo_idx');
                $t->dropIndex('warehouse_detail_documento_idx');
            });
            Schema::table('warehouse_document', function (Blueprint $t) {
                $t->dropIndex('warehouse_document_ruc_almacen_idx');
                $t->dropIndex('warehouse_document_compra_idx');
                $t->dropColumn('referencia');
            });
        }
    }

    /** Las compras se conocen por su id; las ventas, por la hora exacta en que se registraron juntas (solo si no hay duda). */
    private function referenciasAnteriores(): void
    {
        if (Schema::hasTable('facturacion') && Schema::hasTable('tipo_documento')) {
            DB::table('warehouse_document as w')->join('facturacion as f', 'f.id', '=', 'w.facturacion_id')->leftJoin('tipo_documento as t', 't.id', '=', 'f.tipo_documento')
                ->whereNull('w.referencia')->orderBy('w.id')->get(['w.id', 't.descripcion', 'f.num_serie', 'f.num_documento'])
                ->each(fn ($d) => DB::table('warehouse_document')->where('id', $d->id)->update(['referencia' => mb_substr(($d->descripcion ?? 'Compra')." {$d->num_serie}-{$d->num_documento}", 0, 120)]));
        }
        if (! Schema::hasTable('ventas') || ! Schema::hasColumn('ventas', 'fec_crea')) {
            return;
        }
        $nombres = ['01' => 'Factura', '03' => 'Boleta'];
        DB::table('warehouse_document')->whereNull('referencia')->whereNull('facturacion_id')->where('tipo_movimiento', 'SALIDA')->orderBy('id')->get(['id', 'ruc', 'almacen_id', 'fecha'])
            ->each(function ($d) use ($nombres) {
                $ventas = DB::table('ventas')->where('RUCEMPRESA', $d->ruc)->where('fec_crea', $d->fecha)->where('CODALMACEN', (string) $d->almacen_id)->limit(2)->get(['COD_DOCUMENTO', 'SERI_VENTA', 'NUME_VENTA']);
                if ($ventas->count() === 1) {
                    $v = $ventas->first();
                    DB::table('warehouse_document')->where('id', $d->id)->update(['referencia' => ($nombres[trim($v->COD_DOCUMENTO)] ?? 'Ticket')." {$v->SERI_VENTA}-{$v->NUME_VENTA}"]);
                }
            });
    }
};
