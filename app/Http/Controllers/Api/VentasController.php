<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Almacen;
use App\Models\Caja;
use App\Models\CajaTurno;
use App\Models\Cliente;
use App\Models\SerieDocumento;
use App\Models\WarehouseDocument;
use App\Models\WarehouseDocumentDetail;
use App\Models\Promocion;
use App\Models\VentaGuardada;
use App\Services\Autorizador;
use App\Services\CatalogoVenta;
use App\Services\ReglasVenta;
use App\Support\DocumentoIdentidad;
use App\Support\PagosVenta;
use App\Support\TipoComprobante;
use App\Support\TotalesVenta;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Illuminate\Validation\Validator;

class VentasController extends Controller
{
    private const CLIENTE_VARIOS = 'CLIENTES VARIOS';

    /** GET /api/ventas — ventas de la empresa activa. */
    public function index(Request $request)
    {
        try {
            return response()->json(DB::select('SELECT * FROM "ObtenerVentasPorRUC"(?)', [$request->user()->ruc]));
        } catch (\Exception $e) {
            return response()->json(['error' => 'Error al obtener las ventas', 'message' => $e->getMessage()], 500);
        }
    }

    /**
     * GET /api/ventas/configuracion — todo lo que necesita el punto de venta.
     * Serie, almacén y lista de precios salen de la caja del turno; la cajera no los elige.
     */
    public function configuracion(Request $request): JsonResponse
    {
        $user = $request->user();
        $ruc = $user->ruc;
        $turno = CajaTurno::abiertoDe($user->id, $ruc);
        // Un turno anterior a las cajas configurables usa los datos automáticos.
        $caja = $turno ? ($turno->caja ?? new Caja(['ruc' => $ruc, 'nombre' => 'Caja', 'comprobante_defecto' => TipoComprobante::BOLETA])) : null;
        $almacen = $caja?->almacen();
        $lista = $caja?->listaPrecios();

        return response()->json([
            'fecha' => now()->format('Y-m-d'),
            'boleta_monto_identificacion' => TipoComprobante::BOLETA_MONTO_IDENTIFICACION,
            'administra' => $user->administraEmpresaActiva(),
            'turno' => $turno
                ? ['id' => $turno->id, 'abierto_en' => $turno->abierto_en->toIso8601String(), 'monto_apertura' => $turno->monto_apertura]
                : null,
            'cajas' => $turno ? [] : CajaController::cajasParaAbrir($ruc),
            'caja' => $caja ? [
                'nombre' => $caja->nombre,
                'almacen' => $almacen ? ['id' => $almacen->id, 'nombre' => $almacen->nombre, 'sucursal' => $almacen->sucursal] : null,
                'lista_precios' => $lista ? ['id' => $lista->id, 'nombre' => $lista->nombre] : null,
                'comprobante_defecto' => $caja->comprobante_defecto,
                'vender_sin_stock' => (bool) $caja->vender_sin_stock,
                'descuento_maximo' => (float) $caja->descuento_maximo,
                'permite_cambiar_precio' => (bool) $caja->permite_cambiar_precio,
                'ancho_ticket' => (int) ($caja->ancho_ticket ?? 80),
                'imprimir_ticket' => (bool) $caja->imprimir_ticket,
            ] : null,
            'promociones' => $turno ? Promocion::vigentesDe($ruc)->values() : [],
            'tipos' => array_map(fn ($t) => [...$t, 'serie' => $caja?->serie($t['codigo'])], TipoComprobante::catalogo()),
            'formas_pago' => collect($this->formasPago())
                ->map(fn ($f, $id) => ['id' => $id, 'descripcion' => $f['descripcion'], 'efectivo' => $f['efectivo'], 'credito' => $f['credito']])
                ->values(),
        ]);
    }

    /**
     * GET /api/ventas/catalogo?lista_precios_id=&almacen_id=
     * Artículos activos con su precio por defecto (según la lista) y su stock (según el almacén).
     */
    public function catalogo(Request $request): JsonResponse
    {
        $ruc = $request->user()->ruc;
        $request->validate([
            'lista_precios_id' => 'nullable|integer',
            'almacen_id' => 'nullable|integer',
        ]);

        $listaId = $request->filled('lista_precios_id')
            && DB::table('lista_precios')->where('id', $request->lista_precios_id)->where('ruc', $ruc)->exists()
            ? (int) $request->lista_precios_id : null;
        $almacenId = $request->filled('almacen_id')
            && $this->almacenesDeEmpresa($ruc)->contains('id', (int) $request->almacen_id)
            ? (int) $request->almacen_id : null;

        return response()->json(CatalogoVenta::articulos($ruc, $listaId, $almacenId));
    }

    /**
     * POST /api/ventas — registra la venta en una transacción:
     * valida → bloquea la serie → asigna correlativo → inserta cabecera y detalle →
     * guarda/actualiza el cliente → documento de almacén → descuenta inventario.
     */
    public function store(Request $request): JsonResponse
    {
        $user = $request->user();
        $ruc = $user->ruc;
        if (! $ruc) {
            return response()->json(['message' => 'No hay una empresa activa para registrar la venta.'], 422);
        }

        // Reintento de un cobro cuya respuesta se perdió: se devuelve la venta ya registrada.
        $request->validate(['clave' => 'nullable|string|max:40']);
        if ($repetida = $this->ventaDeClave($ruc, $request->clave, $request)) {
            return $repetida;
        }

        // Toda venta pertenece al turno de caja abierto del cajero (arqueo y cierre).
        $turno = CajaTurno::abiertoDe($user->id, $ruc);
        if (! $turno) {
            return response()->json([
                'message' => 'Abre tu turno de caja antes de vender.',
                'errors' => ['turno' => ['Abre tu turno de caja antes de vender.']],
            ], 422);
        }

        [$datos, $articulos] = $this->validarVenta($request, $ruc);

        $cod = $datos['cod_documento'];
        $serie = $datos['seri_venta'];
        $this->validarContraCaja($turno, $cod, $serie, $datos['almacen_id']);
        $sinStock = (bool) $turno->caja?->vender_sin_stock;
        $guardada = $this->ventaGuardada($ruc, $request->input('venta_guardada_id'));

        $reglas = ReglasVenta::evaluar($user, $turno->caja ?? new Caja(['ruc' => $ruc]), $datos['detalles'], (float) ($datos['descuento_global'] ?? 0), $articulos, $guardada, (string) ($datos['cliente_documento'] ?? ''));
        $calculo = $reglas['calculo'];
        if (isset($datos['total_esperado']) && abs((float) $datos['total_esperado'] - $calculo['total']) >= 0.005) {
            throw ValidationException::withMessages(['total' => 'Los precios o las promociones cambiaron: ahora el total es S/ '.number_format($calculo['total'], 2).'.']);
        }
        $totales = TotalesVenta::calcular(array_map(fn ($d, $l) => ['descuento' => $l['descuento']] + $d, $datos['detalles'], $calculo['lineas']));
        $cliente = $this->resolverCliente($datos, $cod, $totales['total']);
        $formas = $this->formasPago();
        $cobro = PagosVenta::distribuir($datos['pagos'] ?? [], $totales['total'], $formas);

        $credito = round(collect($cobro['pagos'])->filter(fn ($p) => $formas[$p['forma_pago_id']]['credito'])->sum('aplicado'), 2);
        $motivos = $reglas['motivos'];
        if ($credito > 0) {
            if ($cliente['numero_documento'] === '') {
                throw ValidationException::withMessages(['cliente_documento' => 'Para vender al crédito indica el DNI o RUC del cliente.']);
            }
            $registrado = Cliente::deEmpresa($ruc)->where('numero_documento', $cliente['numero_documento'])->first();
            // El crédito es del cliente registrado: el nombre que ve quien autoriza no lo escribe la caja.
            if ($registrado) {
                $cliente['razon_social'] = $registrado->razon_social;
            }
            if ($motivo = ReglasVenta::motivoCredito($ruc, $registrado, $cliente['razon_social'], $credito)) {
                $motivos[] = ['tipo' => 'credito', 'detalle' => $motivo];
            }
        }
        $autorizadoPor = $motivos ? Autorizador::exigir($user, array_column($motivos, 'detalle'), $request->pin) : null;

        $clave = $request->clave;
        $huella = $this->huella($request);
        try {
            $resultado = DB::transaction(function () use ($clave, $huella, $datos, $ruc, $user, $cod, $serie, $totales, $cliente, $articulos, $cobro, $turno, $sinStock, $calculo, $reglas, $motivos, $autorizadoPor, $credito, $guardada) {
                // El cierre de caja bloquea esta misma fila: la venta entra completa o el turno ya cerró.
                if (! CajaTurno::whereKey($turno->id)->where('estado', CajaTurno::ABIERTO)->lockForUpdate()->exists()) {
                    throw ValidationException::withMessages(['turno' => 'El turno se acaba de cerrar. Abre uno nuevo para vender.']);
                }

                // Bloquear la serie serializa las ventas concurrentes de la misma serie:
                // dos cajeros no pueden obtener el mismo correlativo.
                SerieDocumento::activas($ruc, $cod)->where('serie', $serie)->lockForUpdate()->firstOrFail();
                $numero = (string) SerieDocumento::siguienteCorrelativo($ruc, $cod, $serie);

                $this->validarStock($ruc, $datos['almacen_id'], $datos['detalles'], $articulos, $sinStock);

                // Otra caja pudo cobrar esta misma venta en espera mientras tanto.
                if ($guardada && ! VentaGuardada::whereKey($guardada->id)->where('estado', VentaGuardada::ABIERTA)->lockForUpdate()->exists()) {
                    throw ValidationException::withMessages(['venta_guardada_id' => 'Esta venta guardada ya se cobró o se descartó en otra caja.']);
                }

                $idCliente = null;
                if ($cliente['numero_documento'] !== '') {
                    $idCliente = Cliente::updateOrCreate(
                        ['ruc_empresa' => $ruc, 'numero_documento' => $cliente['numero_documento']],
                        [
                            'tipo_documento' => $cliente['tipo_documento'],
                            'razon_social' => $cliente['razon_social'],
                            'direccion' => $cliente['direccion'],
                            'fuente' => $cliente['fuente'],
                        ]
                    )->id;
                }

                $ahora = now();
                $local = $this->sucursalDeAlmacen($ruc, $datos['almacen_id']);
                DB::table('ventas')->insert([
                    'COD_DOCUMENTO' => $cod,
                    'SERI_VENTA' => $serie,
                    'NUME_VENTA' => $numero,
                    'RUCEMPRESA' => $ruc,
                    'ID_CLIENTE' => $idCliente,
                    'FEMI_VENTA' => $ahora->format('Y-m-d'),
                    'HORAEMISION' => $ahora->format('H:i:s'),
                    'TNETO_VENTA' => $totales['neto'],
                    'TDES_VENTA' => $calculo['descuento'],
                    'IMPU_VENTA' => $totales['igv'],
                    'TOTAL_VENTA' => $totales['total'],
                    'TCAMB_VENTA' => 1,
                    'VUEL_VENTA' => $cobro['vuelto'],
                    'cierre_caja' => (string) $turno->id,
                    'ESTA_VENTA' => 1,
                    'fec_crea' => $ahora,
                    'CREA_USUARIO' => $user->name,
                    'TIPODOCUMENTOCLI' => $cliente['tipo_documento'],
                    'NUMERODOCUMENTOCLI' => $cliente['numero_documento'],
                    'RAZONSOCIALCLI' => $cliente['razon_social'],
                    'DIRECCIONCLI' => $cliente['direccion'],
                    'NUMEROITEMS' => (string) count($totales['lineas']),
                    'CODALMACEN' => (string) $datos['almacen_id'],
                    // Establecimiento emisor (facturación electrónica)
                    'CODIGOSUCURSAL' => $local?->cod_establecimiento,
                    'NOMBRESUCURSAL' => $local?->nombre,
                    'DIRECCIONSUCURSAL' => $local?->direccion,
                    'DEPARTAMENTOSUCURSAL' => $local?->departamento,
                    'PROVINCIASUCURSAL' => $local?->provincia,
                    'DISTRITOSUCURSAL' => $local?->distrito,
                    'UBIGEOSUCURSAL' => $local?->ubigeo,
                ]);

                foreach ($totales['lineas'] as $i => $linea) {
                    $art = $articulos[$datos['detalles'][$i]['cod_articulo']];
                    DB::table('ventasdetalle')->insert([
                        'RUCEMPRESA' => $ruc,
                        'COD_DOCUMENTO' => $cod,
                        'SERI_VENTA' => $serie,
                        'NUME_VENTA' => $numero,
                        'ID_VENTASD' => $linea['item'],
                        'COD_ARTICULO' => (string) $art->codarticulo,
                        'CODIGOARTINTERNO' => $art->codigo,
                        'COD_UNIDADM' => (string) ($art->codunidad ?? 1),
                        'UNIDADMEDIDA' => $art->siglasunat ?? 'NIU',
                        'CANT_VENTASD' => $linea['cantidad'],
                        'PUNI_VENTASD' => $linea['precio_unitario'],
                        'IMPU_VENTASD' => $linea['igv'],
                        'TNETO_VENTASD' => $linea['neto_unitario'],
                        'TDESC_VENTASD' => $linea['descuento'],
                        'PRECIO_LISTA' => $reglas['precios_lista'][$i],
                        'PROMOCION' => $calculo['lineas'][$i]['promocion'],
                        'TIMP_VENTASD' => $linea['total'],
                        'ESTA_VENTASD' => '1',
                        'TIP_IGV' => 1,
                        'TASA_IMP' => TotalesVenta::TASA_IGV,
                        'FEC_CREA' => $ahora,
                        'CREA_USUARIO' => $user->name,
                    ]);
                }

                // Formas de pago: monto aplicado (efectivo menos vuelto); suman el total de la venta.
                foreach ($cobro['pagos'] as $pago) {
                    DB::table('ventaformapago')->insert([
                        'RUCEMPRESA' => $ruc,
                        'NUME_VENTAS' => $numero,
                        'COD_DOCUMENTO' => $cod,
                        'SERI_VENTA' => $serie,
                        'ID_FPAGO' => (string) $pago['forma_pago_id'],
                        'TMONT_FORMAP' => $pago['aplicado'],
                        'NUM_FORMAP' => $pago['referencia'],
                        'TCAMB_FORMAP' => 1,
                        'ESTA_FORMAP' => 1,
                        'FEC_CREA' => $ahora->format('Y-m-d H:i:s'),
                        'CREA_USUARIO' => $user->name,
                        'CODSUCURSAL' => $local?->cod_establecimiento,
                    ]);
                }

                // Documento de almacén (salida). venta_id queda NULL: `ventas` no tiene PK simple.
                $doc = new WarehouseDocument();
                $doc->ruc = $ruc;
                $doc->almacen_id = $datos['almacen_id'];
                $doc->facturacion_id = null;
                $doc->venta_id = null;
                $doc->user_id = $user->id;
                $doc->operacion_id = 2; // Venta
                $doc->tipo_movimiento = 'SALIDA';
                $doc->referencia = TipoComprobante::nombre($cod)." {$serie}-{$numero}";
                $doc->fecha = $ahora;
                $doc->estado = 1;
                $doc->created_at = $ahora;
                $doc->updated_at = $ahora;
                $doc->save();

                foreach ($datos['detalles'] as $det) {
                    WarehouseDocumentDetail::create([
                        'warehouse_document_id' => $doc->id,
                        'cod_articulo' => $det['cod_articulo'],
                        'cantidad' => $det['cantidad'],
                        'precio_unitario' => $det['precio_unitario'],
                        'costo' => 0,
                        'estado' => 1,
                        'created_at' => $ahora,
                        'updated_at' => $ahora,
                    ]);
                }

                // Una sola sentencia por artículo y siempre en el mismo orden: dos cajas vendiendo lo
                // mismo a la vez no se bloquean ni crean dos filas. Sin fila previa, el stock nace negativo.
                foreach (collect($datos['detalles'])->groupBy('cod_articulo')->map->sum('cantidad')->sortKeys() as $codArticulo => $cantidad) {
                    DB::statement(
                        'INSERT INTO inventario (ruc, almacen_id, cod_articulo, stock, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)
                         ON CONFLICT (ruc, almacen_id, cod_articulo) DO UPDATE SET stock = inventario.stock + excluded.stock, updated_at = excluded.updated_at',
                        [$ruc, $datos['almacen_id'], $codArticulo, -$cantidad, $ahora, $ahora]
                    );
                }

                if ($credito > 0) {
                    // Con el cliente bloqueado se vuelve a mirar el límite: dos cajas no se lo gastan a la vez.
                    $fila = Cliente::whereKey($idCliente)->lockForUpdate()->first();
                    $motivo = ReglasVenta::motivoCredito($ruc, $fila, $cliente['razon_social'], $credito);
                    if ($motivo && ! in_array('credito', array_column($motivos, 'tipo'), true)) {
                        throw ValidationException::withMessages(['autorizacion' => [$motivo]]);
                    }
                    DB::table('cuentas_cobrar')->insert([
                        'ruc' => $ruc, 'cliente_id' => $idCliente, 'cod_documento' => $cod, 'serie' => $serie, 'numero' => $numero,
                        'monto' => $credito, 'saldo' => $credito, 'emitida' => $ahora->toDateString(),
                        'vence' => $datos['credito_vence'] ?? $ahora->copy()->addDays(30)->toDateString(),
                        'estado' => 'pendiente', 'created_at' => $ahora, 'updated_at' => $ahora,
                    ]);
                }
                foreach ($motivos as $m) {
                    Autorizador::registrar($user, $autorizadoPor, $m['tipo'], $m['detalle'], "{$serie}-{$numero}");
                }
                $guardada?->update(['estado' => VentaGuardada::USADA, 'venta' => "{$serie}-{$numero}"]);

                if ($clave) {
                    DB::table('ventas_claves')->insert([
                        'ruc' => $ruc, 'clave' => $clave, 'huella' => $huella, 'cod_documento' => $cod, 'serie' => $serie, 'numero' => $numero,
                        'total' => $totales['total'], 'recibido' => $cobro['recibido'], 'vuelto' => $cobro['vuelto'], 'created_at' => $ahora,
                    ]);
                }

                return ['numero' => $numero, 'warehouse_document_id' => $doc->id];
            }, 3);
        } catch (UniqueConstraintViolationException $e) {
            // Los dos envíos llegaron casi juntos: este se deshizo entero y manda el primero.
            return $this->ventaDeClave($ruc, $clave, $request) ?? throw $e;
        }

        $comprobante = "{$serie}-{$resultado['numero']}";

        return response()->json([
            'success' => true,
            'message' => TipoComprobante::nombre($cod)." {$comprobante} registrada correctamente",
            'venta' => [
                'cod_documento' => $cod,
                'seri_venta' => $serie,
                'nume_venta' => $resultado['numero'],
                'total_venta' => $totales['total'],
                'descuento' => $calculo['descuento'],
                'recibido' => $cobro['recibido'],
                'vuelto' => $cobro['vuelto'],
                'credito' => $credito,
            ],
            'warehouse_document_id' => $resultado['warehouse_document_id'],
        ], 201);
    }

    // Detalle y pagos filtran por RUCEMPRESA: la misma serie y número puede existir en otra
    // empresa. NULL son filas antiguas que no se pudieron atribuir.
    public function showDetails(Request $request, $cod_documento, $seri_venta, $nume_venta): JsonResponse
    {
        $ruc = $request->user()->ruc;
        if (! $this->ventaExiste($ruc, $cod_documento, $seri_venta, $nume_venta)) {
            return response()->json([]);
        }
        $lineas = DB::table('ventasdetalle')
            ->where('COD_DOCUMENTO', $cod_documento)->where('SERI_VENTA', $seri_venta)->where('NUME_VENTA', $nume_venta)
            ->where(fn ($q) => $q->where('RUCEMPRESA', $ruc)->orWhereNull('RUCEMPRESA'))
            ->orderBy('ID_VENTASD')->get();
        $nombres = DB::table('articulos')->where('ruc', $ruc)
            ->whereIn('codarticulo', $lineas->pluck('COD_ARTICULO')->filter(fn ($c) => ctype_digit((string) $c))->map(fn ($c) => (int) $c)
                ->filter(fn ($c) => $c <= 2147483647)->unique()) // un código de barras no cabe en codarticulo
            ->pluck('nombrearticulo', 'codarticulo');

        return response()->json($lineas->map(function ($l) use ($nombres) {
            $l->nombrearticulo = $nombres[(int) $l->COD_ARTICULO] ?? null;

            return $l;
        }));
    }

    public function showPaymentMethods(Request $request, $cod_documento, $seri_venta, $nume_venta): JsonResponse
    {
        $ruc = $request->user()->ruc;
        if (! $this->ventaExiste($ruc, $cod_documento, $seri_venta, $nume_venta)) {
            return response()->json([]);
        }
        $formas = $this->formasPago();

        return response()->json(DB::table('ventaformapago')
            ->where('COD_DOCUMENTO', $cod_documento)->where('SERI_VENTA', $seri_venta)->where('NUME_VENTAS', $nume_venta)
            ->where(fn ($q) => $q->where('RUCEMPRESA', $ruc)->orWhereNull('RUCEMPRESA'))
            ->get()
            ->map(function ($f) use ($formas) {
                $f->FORMA_PAGO = $formas[(int) $f->ID_FPAGO]['descripcion'] ?? "Forma {$f->ID_FPAGO}";

                return $f;
            }));
    }

    // ------------------------------------------------------------------------

    /**
     * @return array{0: array, 1: array<int, object>} datos validados y artículos indexados por codarticulo
     */
    private function validarVenta(Request $request, string $ruc): array
    {
        $request->merge([
            'seri_venta' => TipoComprobante::normalizarSerie($request->seri_venta),
            'cliente_documento' => DocumentoIdentidad::limpiar($request->cliente_documento),
            'cliente_nombre' => trim(preg_replace('/\s+/u', ' ', (string) $request->cliente_nombre)),
            'cliente_direccion' => trim(preg_replace('/\s+/u', ' ', (string) $request->cliente_direccion)),
        ]);

        $articulos = [];
        $validator = validator($request->all(), [
            'cod_documento' => ['required', Rule::in(TipoComprobante::codigos())],
            'seri_venta' => [
                'required', 'string', 'max:4',
                Rule::exists('series_documento', 'serie')
                    ->where('ruc', $ruc)->where('cod_documento', $request->cod_documento)->where('estado', true),
            ],
            'almacen_id' => 'required|integer',
            'cliente_documento' => 'nullable|string|max:11',
            'cliente_nombre' => 'nullable|string|max:150',
            'cliente_direccion' => 'nullable|string|max:150',
            'cliente_fuente' => 'nullable|in:manual,consulta,local',
            'detalles' => 'required|array|min:1|max:200',
            'detalles.*.cod_articulo' => 'required|integer',
            'detalles.*.cantidad' => 'required|numeric|decimal:0,4|gt:0|max:999999',
            'detalles.*.precio_unitario' => 'required|numeric|min:0|max:9999999',
            'detalles.*.precio_editado' => 'nullable|boolean',
            'detalles.*.descuento' => 'nullable|numeric|min:0|max:9999999',
            'descuento_global' => 'nullable|numeric|min:0|max:9999999',
            'total_esperado' => 'nullable|numeric',
            'credito_vence' => 'nullable|date_format:Y-m-d|after_or_equal:today|before:+2 years',
            'pin' => 'nullable|string|max:6',
            'pagos' => 'nullable|array|max:6',
            'pagos.*.forma_pago_id' => 'required|integer',
            'pagos.*.monto' => 'required|numeric|gt:0|max:9999999',
            'pagos.*.referencia' => 'nullable|string|max:50',
        ], [
            'cod_documento.required' => 'Selecciona el tipo de comprobante.',
            'cod_documento.in' => 'Tipo de comprobante no válido.',
            'seri_venta.required' => 'Selecciona la serie.',
            'seri_venta.exists' => 'La serie no está registrada para este comprobante.',
            'almacen_id.required' => 'Selecciona el almacén de salida.',
            'cliente_nombre.max' => 'El nombre del cliente no puede superar 150 caracteres.',
            'cliente_direccion.max' => 'La dirección no puede superar 150 caracteres.',
            'detalles.required' => 'Agrega al menos un artículo.',
            'detalles.min' => 'Agrega al menos un artículo.',
            'detalles.max' => 'Máximo 200 artículos por comprobante.',
            'detalles.*.cod_articulo.required' => 'Selecciona el artículo.',
            'detalles.*.cantidad.required' => 'Ingresa la cantidad.',
            'detalles.*.cantidad.numeric' => 'La cantidad debe ser un número.',
            'detalles.*.cantidad.gt' => 'La cantidad debe ser mayor que 0.',
            'detalles.*.cantidad.decimal' => 'Usa como máximo 4 decimales.',
            'detalles.*.cantidad.max' => 'Cantidad demasiado grande.',
            'detalles.*.precio_unitario.required' => 'Ingresa el precio.',
            'detalles.*.precio_unitario.numeric' => 'El precio debe ser un número.',
            'detalles.*.precio_unitario.min' => 'El precio no puede ser negativo.',
            'detalles.*.precio_unitario.max' => 'Precio demasiado grande.',
            'credito_vence.*' => 'La fecha de pago del crédito no es válida.',
            'pagos.max' => 'Máximo 6 formas de pago por venta.',
            'pagos.*.forma_pago_id.required' => 'Elige la forma de pago.',
            'pagos.*.monto.required' => 'Ingresa el monto.',
            'pagos.*.monto.numeric' => 'El monto debe ser un número.',
            'pagos.*.monto.gt' => 'El monto debe ser mayor que 0.',
            'pagos.*.referencia.max' => 'Máximo 50 caracteres.',
        ]);

        $validator->after(function (Validator $v) use ($request, $ruc, &$articulos) {
            if (! $v->errors()->has('almacen_id') && $request->filled('almacen_id')
                && ! $this->almacenesDeEmpresa($ruc)->contains('id', (int) $request->almacen_id)) {
                $v->errors()->add('almacen_id', 'El almacén no pertenece a la empresa.');
            }

            // Cliente
            $cod = (string) $request->cod_documento;
            $doc = (string) $request->cliente_documento;
            if ($cod === TipoComprobante::FACTURA) {
                if (! DocumentoIdentidad::esRucValido($doc)) {
                    $v->errors()->add('cliente_documento', $doc === '' ? 'La factura requiere el RUC del cliente.' : 'Ingresa un RUC válido (11 dígitos).');
                }
            } elseif ($doc !== '' && ($error = DocumentoIdentidad::error($doc))) {
                $v->errors()->add('cliente_documento', $error);
            }
            if ($doc !== '' && $request->cliente_nombre === '') {
                $v->errors()->add('cliente_nombre', 'Ingresa el nombre o razón social del cliente.');
            }

            // Artículos: deben ser de la empresa y estar activos.
            $codigos = collect($request->input('detalles', []))->pluck('cod_articulo')->filter(fn ($c) => is_numeric($c))->map(fn ($c) => (int) $c)->unique();
            $articulos = DB::table('articulos as a')
                ->leftJoin('unidadmedida as u', 'u.codunidad', '=', 'a.codunidad')
                ->where('a.ruc', $ruc)->where('a.estado', 1)->whereIn('a.codarticulo', $codigos)
                ->get(['a.codarticulo', 'a.codigo', 'a.nombrearticulo', 'a.codunidad', 'a.codfamilia', 'u.siglasunat'])
                ->keyBy('codarticulo')->all();
            foreach ($request->input('detalles', []) as $i => $det) {
                if (is_numeric($det['cod_articulo'] ?? null) && ! isset($articulos[(int) $det['cod_articulo']])) {
                    $v->errors()->add("detalles.{$i}.cod_articulo", 'El artículo no existe o está inactivo.');
                }
            }
        });

        $datos = $validator->validate();
        $datos['almacen_id'] = (int) $datos['almacen_id'];
        $datos['detalles'] = array_values(array_map(fn ($d) => [
            'cod_articulo' => (int) $d['cod_articulo'],
            'cantidad' => (float) $d['cantidad'],
            'precio_unitario' => round((float) $d['precio_unitario'], 4),
            'precio_editado' => (bool) ($d['precio_editado'] ?? true),
            'descuento' => round((float) ($d['descuento'] ?? 0), 2),
        ], $datos['detalles']));

        return [$datos, $articulos];
    }

    /** Datos del cliente a grabar; boleta sin documento = "CLIENTES VARIOS" (hasta el monto SUNAT). */
    private function resolverCliente(array $datos, string $cod, float $total): array
    {
        $doc = (string) ($datos['cliente_documento'] ?? '');

        if ($doc === '' && $cod === TipoComprobante::BOLETA && $total >= TipoComprobante::BOLETA_MONTO_IDENTIFICACION) {
            throw ValidationException::withMessages([
                'cliente_documento' => 'Las boletas desde S/ '.number_format(TipoComprobante::BOLETA_MONTO_IDENTIFICACION, 2).' requieren el DNI o RUC del cliente.',
            ]);
        }

        if ($doc === '') {
            return [
                'tipo_documento' => '',
                'numero_documento' => '',
                'razon_social' => $datos['cliente_nombre'] !== '' ? $datos['cliente_nombre'] : self::CLIENTE_VARIOS,
                'direccion' => null,
                'fuente' => 'manual',
            ];
        }

        return [
            'tipo_documento' => DocumentoIdentidad::tipo($doc),
            'numero_documento' => $doc,
            'razon_social' => mb_strtoupper($datos['cliente_nombre']),
            'direccion' => ($datos['cliente_direccion'] ?? '') !== '' ? $datos['cliente_direccion'] : null,
            'fuente' => ($datos['cliente_fuente'] ?? null) === 'consulta' ? 'consulta' : 'manual',
        ];
    }

    /** Qué se está cobrando, sin el PIN: un reintento es el mismo cobro solo si nada cambió. */
    private function huella(Request $request): string
    {
        $n = fn ($v) => round((float) $v, 4);

        return hash('sha256', json_encode([
            (string) $request->cod_documento, (int) $request->almacen_id, DocumentoIdentidad::limpiar($request->cliente_documento), $n($request->descuento_global),
            array_map(fn ($d) => [(int) ($d['cod_articulo'] ?? 0), $n($d['cantidad'] ?? 0), $n($d['precio_unitario'] ?? 0), $n($d['descuento'] ?? 0)], (array) $request->input('detalles', [])),
            array_map(fn ($p) => [(int) ($p['forma_pago_id'] ?? 0), $n($p['monto'] ?? 0)], (array) $request->input('pagos', [])),
        ]));
    }

    private function ventaGuardada(string $ruc, $id): ?VentaGuardada
    {
        if (! $id) {
            return null;
        }
        $guardada = VentaGuardada::where('ruc', $ruc)->whereKey((int) $id)->first();
        if ($guardada?->estado !== VentaGuardada::ABIERTA) {
            throw ValidationException::withMessages(['venta_guardada_id' => 'Esta venta guardada ya se cobró o se descartó en otra caja.']);
        }

        return $guardada;
    }

    /** Venta ya registrada con esa clave, o null si aún no existe. */
    private function ventaDeClave(string $ruc, ?string $clave, Request $request): ?JsonResponse
    {
        $v = $clave ? DB::table('ventas_claves')->where('ruc', $ruc)->where('clave', $clave)->first() : null;
        if (! $v) {
            return null;
        }
        $cuenta = DB::table('cuentas_cobrar')->where('ruc', $ruc)->where('cod_documento', $v->cod_documento)
            ->where('serie', $v->serie)->where('numero', $v->numero)->value('monto');
        $descuento = DB::table('ventas')->where('RUCEMPRESA', $ruc)->where('COD_DOCUMENTO', $v->cod_documento)
            ->where('SERI_VENTA', $v->serie)->where('NUME_VENTA', $v->numero)->value('TDES_VENTA');
        if ($v->huella !== $this->huella($request)) {
            throw ValidationException::withMessages(['clave' => 'El cobro anterior sí quedó registrado: '.TipoComprobante::nombre($v->cod_documento)
                ." {$v->serie}-{$v->numero} por S/ ".number_format((float) $v->total, 2).'. Vacía esta venta; si falta algo, cóbralo aparte.']);
        }

        return response()->json([
            'success' => true,
            'message' => TipoComprobante::nombre($v->cod_documento)." {$v->serie}-{$v->numero} ya estaba registrada",
            'venta' => [
                'cod_documento' => $v->cod_documento, 'seri_venta' => $v->serie, 'nume_venta' => $v->numero,
                'total_venta' => (float) $v->total, 'descuento' => (float) $descuento,
                'recibido' => (float) $v->recibido, 'vuelto' => (float) $v->vuelto, 'credito' => (float) $cuenta,
            ],
        ]);
    }

    private function ventaExiste(?string $ruc, $cod, $serie, $numero): bool
    {
        return DB::table('ventas')->where('RUCEMPRESA', $ruc)->where('COD_DOCUMENTO', $cod)
            ->where('SERI_VENTA', $serie)->where('NUME_VENTA', $numero)->exists();
    }

    /** La caja manda: se vende de su almacén y con su serie, aunque la petición diga otra cosa. */
    private function validarContraCaja(CajaTurno $turno, string $cod, string $serie, int $almacenId): void
    {
        $caja = $turno->caja;
        if (! $caja) {
            return;
        }
        $serieFija = $caja->{Caja::CAMPO_SERIE[$cod]};
        if ($serieFija && $serieFija !== $serie) {
            throw ValidationException::withMessages(['seri_venta' => "{$caja->nombre} emite con la serie {$serieFija}."]);
        }
        if ($caja->almacen_id && $caja->almacen_id !== $almacenId) {
            throw ValidationException::withMessages(['almacen_id' => "{$caja->nombre} vende de otro almacén."]);
        }
    }

    /**
     * Bloquea el stock (siempre, y en orden) y comprueba que alcance, sumando las líneas repetidas.
     * La caja que vende sin stock también bloquea, para no cruzarse con otra venta.
     */
    private function validarStock(string $ruc, int $almacenId, array $detalles, array $articulos, bool $sinStock): void
    {
        $pedido = collect($detalles)->groupBy('cod_articulo')->map(fn ($l) => $l->sum('cantidad'));
        $stock = DB::table('inventario')->where('ruc', $ruc)->where('almacen_id', $almacenId)
            ->whereIn('cod_articulo', $pedido->keys())->orderBy('cod_articulo')->lockForUpdate()->pluck('stock', 'cod_articulo');
        if ($sinStock) {
            return;
        }

        $faltantes = $pedido->filter(fn ($cant, $cod) => (float) ($stock[$cod] ?? 0) < $cant)
            ->map(fn ($cant, $cod) => sprintf(
                '%s: pides %s, hay %s',
                $articulos[$cod]->nombrearticulo ?? "Artículo {$cod}",
                rtrim(rtrim(number_format($cant, 4, '.', ''), '0'), '.'),
                rtrim(rtrim(number_format((float) ($stock[$cod] ?? 0), 4, '.', ''), '0'), '.')
            ));

        if ($faltantes->isNotEmpty()) {
            throw ValidationException::withMessages(['detalles' => 'Stock insuficiente — '.$faltantes->implode('; ')]);
        }
    }

    /** Formas de pago activas: [id => ['descripcion' => ..., 'efectivo' => bool]]. */
    private function formasPago(): array
    {
        return DB::table('maestroformapago')
            ->where(fn ($q) => $q->whereNull('estado')->orWhere('estado', true))
            ->orderBy('codformapago')
            ->get(['codformapago', 'descripcion', 'tipocredito'])
            ->mapWithKeys(fn ($f) => [(int) $f->codformapago => [
                'descripcion' => mb_convert_case(mb_strtolower(trim($f->descripcion)), MB_CASE_TITLE),
                'efectivo' => mb_strtoupper(trim($f->descripcion)) === 'EFECTIVO',
                'credito' => (bool) $f->tipocredito,
            ]])
            ->all();
    }

    /** Sucursal (establecimiento) a la que pertenece el almacén. */
    private function sucursalDeAlmacen(string $ruc, int $almacenId): ?object
    {
        return DB::table('sucursal as s')
            ->join('sucursal_almacen as sa', 'sa.sucursal_id', '=', 's.id')
            ->where('sa.almacen_id', $almacenId)->where('s.user_ruc', $ruc)->where('sa.estado', 1)
            ->orderBy('s.id')
            ->first(['s.nombre', 's.direccion', 's.cod_establecimiento', 's.ubigeo', 's.departamento', 's.provincia', 's.distrito']);
    }

    /** Almacenes activos de la empresa (vía sucursal_almacen → sucursal). */
    private function almacenesDeEmpresa(?string $ruc): Collection
    {
        return Almacen::deEmpresa($ruc)->map(fn ($a) => (object) ['id' => $a->id, 'nombre' => $a->nombre]);
    }
}
