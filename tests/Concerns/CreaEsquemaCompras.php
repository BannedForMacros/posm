<?php

namespace Tests\Concerns;

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/** Tablas de compras y stock inicial (no están en migraciones). Se usa junto a CreaEsquemaNegocio. */
trait CreaEsquemaCompras
{
    protected function crearEsquemaCompras(): void
    {
        Schema::create('proveedores', function (Blueprint $t) {
            $t->id();
            $t->string('user_ruc', 11);
            $t->string('ruc', 11);
            $t->string('razon_social', 200);
        });
        Schema::create('tipo_documento', function (Blueprint $t) {
            $t->id();
            $t->string('descripcion', 100);
        });
        Schema::create('facturacion', function (Blueprint $t) {
            $t->id();
            $t->smallInteger('tipo_documento');
            $t->string('num_serie', 50);
            $t->string('num_documento', 50);
            $t->unsignedBigInteger('cod_proveedor');
            $t->timestamp('fecha');
            $t->decimal('valor_compra', 18, 2);
            $t->smallInteger('estado')->default(1);
            $t->unsignedBigInteger('sucursal_id')->nullable();
            $t->unsignedBigInteger('almacen_id')->nullable();
            $t->timestamps();
        });
        // Igual que en producción: solo entre compras vigentes.
        DB::statement('CREATE UNIQUE INDEX uq_facturacion_vigente ON facturacion (tipo_documento, num_serie, num_documento, cod_proveedor) WHERE estado = 1');
        Schema::create('detallefacturacion', function (Blueprint $t) {
            $t->id();
            $t->unsignedBigInteger('facturacion_id');
            $t->integer('cod_articulo');
            $t->decimal('cantidad', 14, 4);
            $t->decimal('precio_unitario', 10, 2);
            $t->smallInteger('estado')->default(1);
            $t->timestamps();
        });
        if (! Schema::hasTable('inventario_inicial')) {
            Schema::create('inventario_inicial', function (Blueprint $t) {
                $t->id();
                $t->string('ruc', 11);
                $t->unsignedBigInteger('almacen_id');
                $t->integer('cod_articulo');
                $t->decimal('stock_inicial', 14, 4)->nullable();
                $t->decimal('stock_minimo', 12, 2)->nullable();
                $t->decimal('stock_maximo', 12, 2)->nullable();
                $t->smallInteger('activo')->default(1);
                $t->timestamps();
            });
        }
    }
}
