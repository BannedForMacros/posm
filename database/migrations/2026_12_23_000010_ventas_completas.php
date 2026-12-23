<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Tablas del punto de venta completo: autorizaciones con PIN, promociones, crédito y cobranzas,
 * ventas en espera y cotizaciones, anulaciones y devoluciones.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('cajas', function (Blueprint $t) {
            $t->decimal('descuento_maximo', 5, 2)->default(0);  // % que un operador descuenta sin PIN
            $t->boolean('permite_cambiar_precio')->default(false);
            $t->unsignedSmallInteger('ancho_ticket')->default(80); // 80 | 58 mm
            $t->boolean('imprimir_ticket')->default(false);        // al terminar cada venta
        });
        Schema::table('empresa_user', fn (Blueprint $t) => $t->string('pin')->nullable()); // hash
        Schema::table('clientes', fn (Blueprint $t) => $t->decimal('limite_credito', 14, 2)->nullable()); // null = sin crédito aprobado
        Schema::table('caja_movimientos', function (Blueprint $t) {
            $t->string('origen', 20)->nullable();     // anulacion | devolucion; null = manual
            $t->string('referencia', 60)->nullable(); // B001-15
        });

        Schema::create('autorizaciones', function (Blueprint $t) {
            $t->id();
            $t->string('ruc', 11)->index();
            $t->string('tipo', 20); // descuento | precio | credito | anulacion | devolucion
            $t->unsignedBigInteger('solicitado_por');
            $t->unsignedBigInteger('autorizado_por');
            $t->string('referencia', 60)->nullable();
            $t->string('detalle', 300);
            $t->timestamps();
        });

        Schema::create('promociones', function (Blueprint $t) {
            $t->id();
            $t->string('ruc', 11)->index();
            $t->string('nombre', 60);
            $t->string('tipo', 15);    // porcentaje | precio | lleva_paga | por_cantidad
            $t->decimal('valor', 12, 2)->nullable(); // % o precio unitario
            $t->unsignedInteger('lleva')->nullable();
            $t->unsignedInteger('paga')->nullable();
            $t->decimal('desde', 12, 4)->nullable();  // cantidad mínima (por_cantidad)
            $t->string('alcance', 10); // articulo | familia | todo
            $t->integer('codarticulo')->nullable();
            $t->string('codfamilia', 3)->nullable();
            $t->date('inicia');
            $t->date('termina')->nullable();
            $t->json('dias')->nullable(); // 1 = lunes … 7 = domingo; null = todos
            $t->boolean('activa')->default(true);
            $t->timestamps();
        });

        Schema::create('cuentas_cobrar', function (Blueprint $t) {
            $t->id();
            $t->string('ruc', 11);
            $t->unsignedBigInteger('cliente_id');
            $t->string('cod_documento', 2);
            $t->string('serie', 20);
            $t->string('numero', 20);
            $t->decimal('monto', 14, 2);
            $t->decimal('saldo', 14, 2);
            $t->date('emitida');
            $t->date('vence');
            $t->string('estado', 10)->default('pendiente'); // pendiente | pagada | anulada
            $t->timestamps();
            $t->unique(['ruc', 'cod_documento', 'serie', 'numero']);
            $t->index(['ruc', 'cliente_id', 'estado']);
        });
        Schema::create('cobranzas', function (Blueprint $t) {
            $t->id();
            $t->string('ruc', 11);
            $t->foreignId('cuenta_id')->constrained('cuentas_cobrar');
            $t->unsignedBigInteger('caja_turno_id')->index();
            $t->unsignedBigInteger('user_id');
            $t->integer('forma_pago_id');
            $t->decimal('monto', 14, 2);
            $t->string('referencia', 50)->nullable();
            $t->string('clave', 40)->nullable();
            $t->timestamps();
            $t->unique(['ruc', 'clave']);
        });

        Schema::create('ventas_guardadas', function (Blueprint $t) {
            $t->id();
            $t->string('ruc', 11);
            $t->string('tipo', 12); // espera | cotizacion
            $t->unsignedInteger('numero')->nullable(); // correlativo de la cotización
            $t->string('nombre', 100)->nullable();
            $t->json('contenido');
            $t->decimal('total', 14, 2);
            $t->date('vence')->nullable();
            $t->string('estado', 10)->default('abierta'); // abierta | usada | descartada
            $t->string('venta', 60)->nullable();
            $t->unsignedBigInteger('user_id');
            $t->unsignedBigInteger('caja_id')->nullable();
            $t->timestamps();
            $t->unique(['ruc', 'tipo', 'numero']);
            $t->index(['ruc', 'tipo', 'estado']);
        });

        Schema::create('ventas_anuladas', function (Blueprint $t) {
            $t->id();
            $t->string('ruc', 11);
            $t->string('cod_documento', 2);
            $t->string('serie', 20);
            $t->string('numero', 20);
            $t->decimal('total', 14, 2);
            $t->decimal('efectivo_devuelto', 14, 2)->default(0);
            $t->string('motivo', 200);
            $t->unsignedBigInteger('user_id');
            $t->unsignedBigInteger('autorizado_por');
            $t->unsignedBigInteger('caja_turno_id')->nullable();
            $t->timestamps();
            $t->unique(['ruc', 'cod_documento', 'serie', 'numero']);
        });
        Schema::create('devoluciones', function (Blueprint $t) {
            $t->id();
            $t->string('ruc', 11);
            $t->unsignedInteger('numero');
            $t->string('cod_documento', 2);
            $t->string('serie', 20);
            $t->string('numero_venta', 20);
            $t->decimal('total', 14, 2);
            $t->integer('forma_pago_id')->nullable(); // cómo se devolvió el dinero
            $t->decimal('aplicado_credito', 14, 2)->default(0);
            $t->string('motivo', 200);
            $t->unsignedBigInteger('user_id');
            $t->unsignedBigInteger('autorizado_por');
            $t->unsignedBigInteger('caja_turno_id')->nullable();
            $t->string('clave', 40)->nullable();
            $t->timestamps();
            $t->unique(['ruc', 'numero']);
            $t->unique(['ruc', 'clave']);
            $t->index(['ruc', 'cod_documento', 'serie', 'numero_venta']);
        });
        Schema::create('devolucion_detalle', function (Blueprint $t) {
            $t->id();
            $t->foreignId('devolucion_id')->constrained('devoluciones')->cascadeOnDelete();
            $t->integer('item'); // ventasdetalle.ID_VENTASD
            $t->integer('cod_articulo');
            $t->decimal('cantidad', 14, 4);
            $t->decimal('monto', 14, 2);
        });

        // En los tests estas tablas se crean después de migrar, ya completas.
        if (Schema::hasTable('ventasdetalle')) {
            Schema::table('ventasdetalle', function (Blueprint $t) {
                $t->decimal('PRECIO_LISTA', 14, 4)->nullable();  // precio de catálogo cuando se cobró otro
                $t->string('PROMOCION', 60)->nullable();
            });
        }
        if (Schema::hasTable('maestroformapago') && ! DB::table('maestroformapago')->where('tipocredito', true)->exists()) {
            DB::table('maestroformapago')->insert([
                'codformapago' => ((int) DB::table('maestroformapago')->max('codformapago')) + 1,
                'descripcion' => 'CRÉDITO', 'estado' => true, 'tipocredito' => true,
            ]);
        }
        if (Schema::hasTable('maestroformapago')) {
            DB::table('maestroformapago')->where('tipocredito', true)->update(['estado' => true]); // down() lo apaga
        }
        if (Schema::hasTable('operacion') && ! DB::table('operacion')->where('descripcion', 'Devolución de venta')->exists()) {
            DB::table('operacion')->insert(['descripcion' => 'Devolución de venta', 'tipo_movimiento' => 'ENTRADA', 'cod_sunat' => '05',
                'estado' => 1, 'created_at' => now(), 'updated_at' => now()]);
        }
    }

    public function down(): void
    {
        foreach (['devolucion_detalle', 'devoluciones', 'ventas_anuladas', 'ventas_guardadas', 'cobranzas', 'cuentas_cobrar', 'promociones', 'autorizaciones'] as $tabla) {
            Schema::dropIfExists($tabla);
        }
        if (Schema::hasTable('ventasdetalle')) {
            Schema::table('ventasdetalle', fn (Blueprint $t) => $t->dropColumn(['PRECIO_LISTA', 'PROMOCION']));
        }
        if (Schema::hasTable('maestroformapago')) {
            DB::table('maestroformapago')->where('tipocredito', true)->update(['estado' => false]); // puede tener ventas
        }
        Schema::table('caja_movimientos', fn (Blueprint $t) => $t->dropColumn(['origen', 'referencia']));
        Schema::table('clientes', fn (Blueprint $t) => $t->dropColumn('limite_credito'));
        Schema::table('empresa_user', fn (Blueprint $t) => $t->dropColumn('pin'));
        Schema::table('cajas', fn (Blueprint $t) => $t->dropColumn(['descuento_maximo', 'permite_cambiar_precio', 'ancho_ticket', 'imprimir_ticket']));
    }
};
