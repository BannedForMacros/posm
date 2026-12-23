<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

// Controladores
use App\Http\Controllers\Api\ArticuloController;
use App\Http\Controllers\Api\VentasController;
use App\Http\Controllers\Api\VentaGuardadaController;
use App\Http\Controllers\Api\SerieDocumentoController;
use App\Http\Controllers\Api\CajaController;
use App\Http\Controllers\Api\CajaConfiguracionController;
use App\Http\Controllers\Api\ClienteController;
use App\Http\Controllers\Api\PromocionController;
use App\Http\Controllers\Api\CuentaCobrarController;
use App\Http\Controllers\Api\PinController;
use App\Http\Controllers\Api\AutorizacionController;
use App\Http\Controllers\Api\UnidadMedidaController;
use App\Http\Controllers\Api\FamiliaController;
use App\Http\Controllers\Api\ArticuloManageController;
use App\Http\Controllers\Api\FacturacionController; 
use App\Http\Controllers\Api\ProveedoresController;
use App\Http\Controllers\Api\SucursalesController;
use App\Http\Controllers\Api\AlmacenesController;
use App\Http\Controllers\Api\InventarioInicialController;
use App\Http\Controllers\Api\ListaPreciosController;
use App\Http\Controllers\Api\OperacionController;
use App\Http\Controllers\Api\WarehouseDocumentController;
use App\Http\Controllers\Api\WarehouseDocumentDetailController;
use App\Http\Controllers\Api\InventarioController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\DetalleFacturacionController;
use App\Http\Controllers\Api\TipoDocumentoController;
use App\Http\Controllers\Admin\DashboardController as AdminDashboardController;
use App\Http\Controllers\Admin\EmpresaController as AdminEmpresaController;
use App\Http\Controllers\Admin\LocalController as AdminLocalController;
use App\Http\Controllers\Admin\UsuarioController as AdminUsuarioController;
use App\Http\Controllers\EmpresaActivaController;
use App\Http\Controllers\ProfileController;









// Ruta raíz
Route::get('/', function () {
    return Inertia::render('Welcome');
});

Route::get('/login', function () {
    return Inertia::render('Auth/Login');
})->name('login');

// Perfil del usuario (disponible incluso sin empresa activa)
Route::middleware(['auth', 'tenant'])->group(function () {
    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::delete('/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');
});

// Selector de empresa y páginas sin tenant asignado
Route::middleware(['auth', 'tenant'])->group(function () {
    Route::get('/sin-empresa', function () {
        return Inertia::render('SinEmpresa');
    })->name('sin-empresa');

    Route::post('/empresa-activa/{empresa}', [EmpresaActivaController::class, 'store'])
        ->name('empresa-activa.store');

    Route::delete('/empresa-activa', [EmpresaActivaController::class, 'destroy'])
        ->name('empresa-activa.destroy');
});

// Panel del superadministrador (usuarios, empresas y locales)
Route::middleware(['auth', 'tenant', 'superadmin'])
    ->prefix('admin')
    ->name('admin.')
    ->group(function () {
        Route::get('/', [AdminDashboardController::class, 'index'])->name('dashboard');

        Route::get('/empresas', [AdminEmpresaController::class, 'index'])->name('empresas.index');
        Route::post('/empresas', [AdminEmpresaController::class, 'store'])->name('empresas.store');
        Route::get('/empresas/{empresa}', [AdminEmpresaController::class, 'show'])->name('empresas.show');
        Route::put('/empresas/{empresa}', [AdminEmpresaController::class, 'update'])->name('empresas.update');
        Route::patch('/empresas/{empresa}/estado', [AdminEmpresaController::class, 'toggleEstado'])->name('empresas.estado');
        Route::post('/empresas/{empresa}/usuarios', [AdminEmpresaController::class, 'attachUser'])->name('empresas.usuarios.store');
        Route::delete('/empresas/{empresa}/usuarios/{usuario}', [AdminEmpresaController::class, 'detachUser'])->name('empresas.usuarios.destroy');
        Route::post('/empresas/{empresa}/entrar', [EmpresaActivaController::class, 'store'])->name('empresas.entrar');

        Route::get('/usuarios', [AdminUsuarioController::class, 'index'])->name('usuarios.index');
        Route::post('/usuarios', [AdminUsuarioController::class, 'store'])->name('usuarios.store');
        Route::put('/usuarios/{usuario}', [AdminUsuarioController::class, 'update'])->name('usuarios.update');
        Route::patch('/usuarios/{usuario}/estado', [AdminUsuarioController::class, 'toggleEstado'])->name('usuarios.estado');
        Route::delete('/usuarios/{usuario}', [AdminUsuarioController::class, 'destroy'])->name('usuarios.destroy');

        Route::get('/locales', [AdminLocalController::class, 'index'])->name('locales.index');
        Route::post('/locales', [AdminLocalController::class, 'store'])->name('locales.store');
        Route::put('/locales/{local}', [AdminLocalController::class, 'update'])->name('locales.update');
        Route::patch('/locales/{local}/estado', [AdminLocalController::class, 'toggleEstado'])->name('locales.estado');
    });

// Rutas protegidas por autenticación y con empresa activa
Route::middleware(['auth', 'tenant', 'empresa'])->group(function () {
    Route::get('/dashboard', function () {
        return Inertia::render('Dashboard', [
            'user' => auth()->user(),
        ]);
    })->name('dashboard');


Route::prefix('api/dashboard')->group(function () {
    Route::get('/graficos', [DashboardController::class, 'dashboardGraficos'])
         ->name('api.dashboard.graficos');
});

// *********************************************************************
    // SECCIÓN CORREGIDA: Warehouse Documents dentro del grupo de autenticación
    // *********************************************************************
    Route::get('/warehouse-documents', function (Request $request) {
        return Inertia::render('Warehouse/Index', [ // <-- si tu archivo es "Index.jsx"
            'articulos' => [],
            'filters'   => [
                'almacen_id' => null,
                'search'     => ''
            ],
        ]);
    })->name('warehouse_documents.index');

    Route::get('/warehouse-movements', function () {
        return Inertia::render('Warehouse/MovementsIndex'); // <-- si tu archivo es "MovementsIndex.jsx"
    })->name('warehouse.movements.index');

    Route::prefix('api')->group(function() {
        // Rutas warehouse-documents
        Route::prefix('warehouse-documents')->group(function() {
            Route::get('/', [WarehouseDocumentController::class, 'index']);
            Route::get('/{id}', [WarehouseDocumentController::class, 'show']);
        });
        // RUTA /api/warehouse-movements
        Route::get('/warehouse-movements', [WarehouseDocumentDetailController::class, 'movementsIndex']);
    });
    

    /**
     * FAMILIAS (CRUD) - usando 'id' como PK
     */
    Route::get('/familias', function () {
        return Inertia::render('Familias/index');
    })->name('familias');

    Route::prefix('api/familias')->group(function () {
        // Listar familias
        Route::get('/', [FamiliaController::class, 'index'])
            ->name('api.familias.index');
        // Crear nueva familia
        Route::post('/', [FamiliaController::class, 'store'])
            ->name('api.familias.store');
        // Mostrar familia por ID
        Route::get('/{id}', [FamiliaController::class, 'show'])
            ->name('api.familias.show');
        // Actualizar familia por ID
        Route::put('/{id}', [FamiliaController::class, 'update'])
            ->name('api.familias.update');
        // Eliminar (lógica) familia por ID
        Route::delete('/{id}', [FamiliaController::class, 'destroy'])
            ->name('api.familias.destroy');
    });
        // Vista Inertia para sucursales
        Route::get('/sucursales', function() {
            return Inertia::render('Sucursales/index', [
                'ubigeo' => \App\Support\Ubigeo::catalogo(),
            ]);
        })->name('sucursales.index');
    
        // API Sucursales
        Route::prefix('api/sucursales')->group(function() {
            Route::get('/', [SucursalesController::class, 'index'])
                ->name('api.sucursales.index');
            Route::post('/', [SucursalesController::class, 'store'])
                ->name('api.sucursales.store');
            Route::put('/{id}', [SucursalesController::class, 'update'])
                ->name('api.sucursales.update');
            Route::delete('/{id}', [SucursalesController::class, 'destroy'])
                ->name('api.sucursales.destroy');
        });

// Vista Inertia para Almacenes
Route::get('/almacenes', function() {
    return Inertia::render('Almacenes/Index');
})->name('almacenes.index');

// Rutas API para Almacenes
Route::prefix('api/almacenes')->group(function() {
    Route::get('/', [AlmacenesController::class, 'index'])
         ->name('api.almacenes.index');

    Route::post('/', [AlmacenesController::class, 'store'])
         ->name('api.almacenes.store');

    Route::put('/{id}', [AlmacenesController::class, 'update'])
         ->name('api.almacenes.update');

    Route::delete('/{id}', [AlmacenesController::class, 'destroy'])
         ->name('api.almacenes.destroy');
});

        // Vista Inertia para Inventario Inicial
        Route::get('/inventario-inicial', function () {
            return Inertia::render('InventarioInicial/Index');
        })->name('inventario_inicial.index');

        // API Inventario Inicial
        Route::prefix('api/inventario-inicial')->group(function () {
            // GET /api/inventario-inicial
            Route::get('/', [InventarioInicialController::class, 'index'])
                ->name('api.inventario_inicial.index');
            
            // POST /api/inventario-inicial/registrar-stock
            Route::post('/registrar-stock', [InventarioInicialController::class, 'registrarStockInicial'])
                ->name('api.inventario_inicial.registrar_stock');
        
            // POST /api/inventario-inicial/update-estado
            Route::post('/update-estado', [InventarioInicialController::class, 'updateEstado'])
                ->name('api.inventario_inicial.update_estado');
            
            Route::get('/stock', [InventarioInicialController::class, 'showStockInicial'])
                ->name('api.inventario_inicial.show_stock');
            
            Route::post('/registrar-minmax', [InventarioInicialController::class, 'registrarMinMax'])
                ->name('api.inventario_inicial.registrar_minmax');
        });


            // Rutas de inventario
            // Rutas API
            Route::prefix('api')->group(function() {
                Route::get('/inventario', [InventarioController::class, 'apiIndex'])
                    ->name('api.inventario.index');
            });

            // Ruta Inertia (si quieres una vista en /inventario)
            Route::get('/inventario', function () {
                return Inertia::render('Inventario/Index');
            })->name('inventario.index');

        //LISTA PRECIOS: 
        Route::prefix('api/listaprecios')->group(function() {
            // GET /api/listaprecios
            Route::get('/', [ListaPreciosController::class, 'index']);
        
            // POST /api/listaprecios (crear lista con detalle)
            Route::post('/', [ListaPreciosController::class, 'store']);
        
            // GET /api/listaprecios/detalle/{id} (obtener detalle)
            Route::get('/detalle/{id}', [ListaPreciosController::class, 'showDetalle']);
        
            // PUT /api/listaprecios/detalle/{id} (editar precios)
            Route::put('/detalle/{id}', [ListaPreciosController::class, 'updateDetalle']);
        
            // PUT /api/listaprecios/desactivar/{id}
            Route::put('/desactivar/{id}', [ListaPreciosController::class, 'desactivar']);
          });
        
          // Vista React principal
          Route::get('/lista-precios', function () {
            return Inertia::render('ListaPrecios/index');
          })->name('lista_precios.index');

    /**
     * ARTÍCULOS MANAGEMENT (CRUD)
     * (sigue usando 'codarticulo' como PK, si así lo deseas)
     */
    Route::get('/articulos-manage', function () {
        return Inertia::render('ArticuloManage/index');
    })->name('articulos.manage');

    Route::prefix('api/articulos-manage')->group(function () {
        Route::get('/', [ArticuloManageController::class, 'index'])
            ->name('api.articulos_manage.index');
        Route::post('/', [ArticuloManageController::class, 'store'])
            ->name('api.articulos_manage.store');
        // Antes de /{codarticulo} para que no la capture como un ID.
        Route::get('/siguiente-codigo', [ArticuloManageController::class, 'siguienteCodigo'])
            ->name('api.articulos_manage.siguiente_codigo');
        Route::get('/{codarticulo}', [ArticuloManageController::class, 'show'])
            ->name('api.articulos_manage.show');
        Route::get('/{codarticulo}/foto', [ArticuloManageController::class, 'foto'])
            ->name('api.articulos_manage.foto');
        Route::post('/{codarticulo}/foto', [ArticuloManageController::class, 'guardarFoto'])
            ->name('api.articulos_manage.foto.store');
        Route::delete('/{codarticulo}/foto', [ArticuloManageController::class, 'quitarFoto'])
            ->name('api.articulos_manage.foto.destroy');
        Route::put('/{codarticulo}', [ArticuloManageController::class, 'update'])
            ->name('api.articulos_manage.update');
        Route::delete('/{codarticulo}', [ArticuloManageController::class, 'destroy'])
            ->name('api.articulos_manage.destroy');
    });
    // TIPO DOCUMENTO : 

Route::get('tipo_documento', [TipoDocumentoController::class, 'index']);
Route::get('/api/tipo_documento', [TipoDocumentoController::class, 'index']);



    /**
     * COMPRAS (antes “facturacion”)
     * - Rutas de la API (prefix('api/compras'))
     * - Ruta para la vista Inertia (GET /compras)
     */
    Route::prefix('api')->group(function() {
        Route::prefix('compras')->group(function() {
            Route::get('/', [FacturacionController::class, 'index']);   // GET /api/compras
            Route::post('/', [FacturacionController::class, 'store']); // POST /api/compras
            Route::get('/{id}', [FacturacionController::class, 'show']);      
            Route::put('/{id}', [FacturacionController::class, 'update']);    
            Route::delete('/{id}', [FacturacionController::class, 'destroy']);
        });
    });

    // Vista principal para Compras
    // (renderiza tu componente Inertia, p.ej. 'Compras/index' o 'ComprasManage')

    Route::prefix('api')->group(function() {
        Route::prefix('facturacion')->group(function() {
            Route::get('/', [FacturacionController::class, 'index']);
            Route::post('/', [FacturacionController::class, 'store']);
            Route::get('/{id}', [FacturacionController::class, 'show']);
            Route::put('/{id}', [FacturacionController::class, 'update']);
            Route::delete('/{id}', [FacturacionController::class, 'destroy']);
        });
    
    // Rutas para DetalleFacturacion
    Route::prefix('detalle-facturacion')->group(function() {
        // GET /api/detalle-facturacion?facturacion_id=...
        Route::get('/', [DetalleFacturacionController::class, 'index']);
        
        // POST /api/detalle-facturacion
        Route::post('/', [DetalleFacturacionController::class, 'store']);
        
        // GET /api/detalle-facturacion/{id}
        Route::get('/{id}', [DetalleFacturacionController::class, 'show']);
        
        // PUT /api/detalle-facturacion/{id}
        Route::put('/{id}', [DetalleFacturacionController::class, 'update']);
        
        // DELETE /api/detalle-facturacion/{id}
        Route::delete('/{id}', [DetalleFacturacionController::class, 'destroy']);
    });
    });
    
    Route::get('/facturacion', function() {
        return Inertia::render('Compras/index'); 
    })->name('facturacion.manage');
    

    //OPERACION SUNAT
    Route::prefix('api')->group(function() {
        Route::prefix('operaciones')->group(function() {
            Route::get('/', [OperacionController::class, 'index']);
            Route::post('/', [OperacionController::class, 'store']);
            Route::get('/{id}', [OperacionController::class, 'show']);
            Route::put('/{id}', [OperacionController::class, 'update']);
            Route::delete('/{id}', [OperacionController::class, 'destroy']);
        });
    });
/**
 * VENTAS
 */
// Vista principal de Ventas con Inertia
Route::get('/ventas', function () {
    return Inertia::render('Ventas/index'); // <- Componente React principal de Ventas
})->name('ventas.index');

// Rutas de la API para Ventas
Route::prefix('api/ventas')->group(function () {

    // Listar ventas
    Route::get('/', [VentasController::class, 'index'])
         ->name('api.ventas.index');

    // Crear nueva venta (POST /api/ventas)
    Route::post('/', [VentasController::class, 'store'])
         ->name('api.ventas.store');

    // Series de comprobante (desplegable + siguiente correlativo)
    Route::get('/series', [SerieDocumentoController::class, 'index'])
         ->name('api.ventas.series.index');
    Route::post('/series', [SerieDocumentoController::class, 'store'])
         ->name('api.ventas.series.store');

    // Datos para el formulario "Crear venta"
    Route::get('/configuracion', [VentasController::class, 'configuracion'])
         ->name('api.ventas.configuracion');
    Route::get('/catalogo', [VentasController::class, 'catalogo'])
         ->name('api.ventas.catalogo');

    // Rutas para detalles y formas de pago (si las mantienes):
    Route::get('/detalles/{cod_documento}/{seri_venta}/{nume_venta}',
        [VentasController::class, 'showDetails']
    )->name('api.ventas.detalles');

    Route::get('/formas-pago/{cod_documento}/{seri_venta}/{nume_venta}',
        [VentasController::class, 'showPaymentMethods']
    )->name('api.ventas.formas_pago');

    // Las gráficas y estadísticas viven en DashboardController (api/dashboard/graficos).
});

// Anular, devolver e imprimir ventas
Route::get('/api/ventas/devueltas', [\App\Http\Controllers\Api\AnulacionController::class, 'devueltas'])->name('api.ventas.devueltas');
Route::post('/api/ventas/anular', [\App\Http\Controllers\Api\AnulacionController::class, 'anular'])->name('api.ventas.anular');
Route::post('/api/ventas/devolver', [\App\Http\Controllers\Api\AnulacionController::class, 'devolver'])->name('api.ventas.devolver');
Route::get('/api/ventas/{cod}/{serie}/{numero}/estado', [\App\Http\Controllers\Api\AnulacionController::class, 'estado'])->name('api.ventas.estado');
Route::get('/ventas/{cod}/{serie}/{numero}/ticket', [\App\Http\Controllers\TicketController::class, 'venta'])->name('ventas.ticket');
Route::get('/devoluciones/{id}/ticket', [\App\Http\Controllers\TicketController::class, 'devolucion'])->name('devoluciones.ticket');

// Clientes: busca en la empresa y, si no existe, consulta SUNAT/RENIEC (API DBPeru).
// Caja: turnos (apertura, arqueo y cierre)
Route::get('/caja', fn () => Inertia::render('Caja/index'))->name('caja.index');
Route::prefix('api/caja')->group(function () {
    Route::get('/turno-actual', [CajaController::class, 'actual'])->name('api.caja.actual');
    Route::post('/abrir', [CajaController::class, 'abrir'])->name('api.caja.abrir');
    Route::post('/cerrar', [CajaController::class, 'cerrar'])->name('api.caja.cerrar');
    Route::get('/turnos', [CajaController::class, 'index'])->name('api.caja.turnos');
    Route::get('/turnos/{id}', [CajaController::class, 'show'])->name('api.caja.turnos.show');
    Route::post('/turnos/{id}/cerrar', [CajaController::class, 'cerrar'])->name('api.caja.turnos.cerrar');
    Route::post('/movimientos', [CajaController::class, 'movimiento'])->name('api.caja.movimientos');
});
Route::get('/caja/turnos/{id}/imprimir', [CajaController::class, 'imprimir'])->name('caja.turnos.imprimir');

// Configuración de las cajas (solo quien administra; lo valida el controlador)
Route::get('/cajas', fn () => Inertia::render('Cajas/index'))->name('cajas.index');
Route::prefix('api/cajas')->group(function () {
    Route::get('/', [CajaConfiguracionController::class, 'index'])->name('api.cajas.index');
    Route::post('/', [CajaConfiguracionController::class, 'store'])->name('api.cajas.store');
    Route::put('/{id}', [CajaConfiguracionController::class, 'update'])->whereNumber('id')->name('api.cajas.update');
});

// Ventas en espera y cotizaciones
Route::prefix('api/ventas-guardadas')->whereNumber('id')->group(function () {
    Route::get('/', [VentaGuardadaController::class, 'index'])->name('api.ventas_guardadas.index');
    Route::post('/', [VentaGuardadaController::class, 'store'])->name('api.ventas_guardadas.store');
    Route::get('/{id}', [VentaGuardadaController::class, 'show'])->name('api.ventas_guardadas.show');
    Route::put('/{id}', [VentaGuardadaController::class, 'update'])->name('api.ventas_guardadas.update');
    Route::delete('/{id}', [VentaGuardadaController::class, 'destroy'])->name('api.ventas_guardadas.destroy');
});
Route::get('/cotizaciones/{id}/imprimir', [VentaGuardadaController::class, 'imprimir'])->whereNumber('id')->name('cotizaciones.imprimir');

// Promociones, cuentas por cobrar, PIN y autorizaciones (los permisos los valida cada controlador)
Route::get('/promociones', fn () => Inertia::render('Promociones/index'))->name('promociones.index');
Route::prefix('api/promociones')->group(function () {
    Route::get('/', [PromocionController::class, 'index'])->name('api.promociones.index');
    Route::post('/', [PromocionController::class, 'store'])->name('api.promociones.store');
    Route::get('/articulos', [PromocionController::class, 'articulos'])->name('api.promociones.articulos');
    Route::put('/{id}', [PromocionController::class, 'update'])->whereNumber('id')->name('api.promociones.update');
    Route::patch('/{id}/activa', [PromocionController::class, 'activar'])->whereNumber('id')->name('api.promociones.activar');
    Route::delete('/{id}', [PromocionController::class, 'destroy'])->whereNumber('id')->name('api.promociones.destroy');
});
Route::get('/cuentas-cobrar', fn () => Inertia::render('CuentasCobrar/index'))->name('cuentas_cobrar.index');
Route::get('/cuentas-cobrar/cobranzas/{id}/imprimir', [CuentaCobrarController::class, 'imprimir'])->whereNumber('id')->name('cuentas_cobrar.recibo');
Route::prefix('api/cuentas-cobrar')->group(function () {
    Route::get('/', [CuentaCobrarController::class, 'index'])->name('api.cuentas_cobrar.index');
    Route::get('/cobranzas', [CuentaCobrarController::class, 'cobranzas'])->name('api.cuentas_cobrar.cobranzas');
    Route::post('/{id}/cobrar', [CuentaCobrarController::class, 'cobrar'])->whereNumber('id')->name('api.cuentas_cobrar.cobrar');
});
Route::get('/api/mi-pin', [PinController::class, 'show'])->name('api.mi_pin.show');
Route::put('/api/mi-pin', [PinController::class, 'update'])->name('api.mi_pin.update');
Route::get('/cajas/autorizaciones', fn () => Inertia::render('Cajas/Autorizaciones'))->name('cajas.autorizaciones');
Route::get('/api/autorizaciones', [AutorizacionController::class, 'index'])->name('api.autorizaciones.index');

// Reportes de venta (solo quien administra; lo valida el controlador)
Route::get('/reportes', fn () => Inertia::render('Reportes/index'))->name('reportes.index');
Route::get('/api/reportes/ventas', [\App\Http\Controllers\Api\ReporteVentasController::class, 'index'])->name('api.reportes.ventas');
Route::get('/api/reportes/ventas/productos', [\App\Http\Controllers\Api\ReporteVentasController::class, 'productos'])->name('api.reportes.ventas.productos');
Route::get('/api/reportes/ventas/exportar', [\App\Http\Controllers\Api\ReporteVentasController::class, 'exportar'])->name('api.reportes.ventas.exportar');

// Punto de venta a pantalla completa
Route::get('/pos', fn () => Inertia::render('Pos/index'))->name('pos');

Route::get('/clientes', fn () => Inertia::render('Clientes/index'))->name('clientes.index');
Route::get('/api/clientes', [ClienteController::class, 'index'])->name('api.clientes.index');
Route::post('/api/clientes', [ClienteController::class, 'store'])->name('api.clientes.store');
Route::put('/api/clientes/{id}', [ClienteController::class, 'update'])->name('api.clientes.update');
Route::delete('/api/clientes/{id}', [ClienteController::class, 'destroy'])->name('api.clientes.destroy');
Route::get('/api/clientes/buscar', [ClienteController::class, 'buscar'])
     ->middleware('throttle:30,1')
     ->name('api.clientes.buscar');

// Unidades de medida: sistema (solo lectura) + propias de la empresa.
Route::get('/unidades-medida', fn () => Inertia::render('UnidadesMedida/index', [
    'codigosSunat' => \App\Support\UnidadSunat::catalogo(),
]))->name('unidades_medida');
Route::prefix('api/unidades-medida')->group(function () {
    Route::get('/', [UnidadMedidaController::class, 'index'])->name('api.unidades_medida.index');
    Route::post('/', [UnidadMedidaController::class, 'store'])->name('api.unidades_medida.store');
    Route::put('/{codunidad}', [UnidadMedidaController::class, 'update'])->name('api.unidades_medida.update');
    Route::delete('/{codunidad}', [UnidadMedidaController::class, 'destroy'])->name('api.unidades_medida.destroy');
});

     /**
     * PROVEEDORES
     */
    // Ruta para la vista Inertia
    Route::get('/proveedores', function () {
        return Inertia::render('Proveedores/index');
    })->name('proveedores.index');

    // Rutas de la API para Proveedores
    Route::prefix('api/proveedores')->group(function () {
        Route::get('/', [ProveedoresController::class, 'index']);   // GET /api/proveedores
        Route::post('/', [ProveedoresController::class, 'store']); // POST /api/proveedores
        Route::get('/{id}', [ProveedoresController::class, 'show']);
        Route::put('/{id}', [ProveedoresController::class, 'update']);
        Route::delete('/{id}', [ProveedoresController::class, 'destroy']);
    });

    /**
     * ARTÍCULOS — requieren sesión: los datos son por empresa (ruc)
     */
    Route::get('/articulos', function () {
        return Inertia::render('Articulos');
    })->name('articulos');

    Route::get('/articulos/{id}', function ($id) {
        return Inertia::render('ArticuloDetalle', ['id' => $id]);
    })->name('articulos.detalle');

    Route::prefix('api/articulos')->group(function () {
        Route::get('/', [ArticuloController::class, 'index'])
            ->name('api.articulos');
        Route::get('/{id}', [ArticuloController::class, 'show'])
            ->name('api.articulos.show');
    });
});


require __DIR__.'/auth.php';
