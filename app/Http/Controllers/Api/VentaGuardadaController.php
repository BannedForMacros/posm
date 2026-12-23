<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Caja;
use App\Models\CajaTurno;
use App\Models\VentaGuardada;
use App\Services\Autorizador;
use App\Services\ReglasVenta;
use App\Support\TenantContext;
use App\Support\TipoComprobante;
use Illuminate\Contracts\View\View;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Ventas en espera y cotizaciones. Las ve cualquier caja de la empresa.
 *
 * Una cotización compromete a la empresa: sus precios y descuentos se autorizan al hacerla y
 * después se cobran sin volver a pedir permiso, mientras esté vigente.
 */
class VentaGuardadaController extends Controller
{
    /** Más allá, congelar los precios lo decide quien administra. */
    private const DIAS_SIN_PERMISO = 30;

    public function index(Request $request): JsonResponse
    {
        $request->validate(['tipo' => ['required', Rule::in([VentaGuardada::ESPERA, VentaGuardada::COTIZACION])]]);

        return response()->json(VentaGuardada::with('user:id,name')->where('ruc', $request->user()->ruc)
            ->where('tipo', $request->tipo)->where('estado', VentaGuardada::ABIERTA)
            ->orderByDesc('id')->limit(200)->get()->map(fn ($g) => $this->formato($g)));
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $g = $this->buscar($request, $id);

        return response()->json([...$this->formato($g), 'contenido' => $g->contenido]);
    }

    public function store(Request $request): JsonResponse
    {
        return response()->json(['guardada' => $this->formato($this->guardar($request, null))], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        return response()->json(['guardada' => $this->formato($this->guardar($request, $this->buscar($request, $id)))]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $this->buscar($request, $id)->update(['estado' => VentaGuardada::DESCARTADA]);

        return response()->json(['message' => 'Descartada']);
    }

    public function imprimir(Request $request, int $id): View
    {
        $g = VentaGuardada::with('user:id,name')->where('ruc', $request->user()->ruc)->where('tipo', VentaGuardada::COTIZACION)->findOrFail($id);

        return view('ventas-guardadas.cotizacion', ['cotizacion' => $g, 'empresa' => app(TenantContext::class)->empresa()]);
    }

    private function guardar(Request $request, ?VentaGuardada $actual): VentaGuardada
    {
        $user = $request->user();
        $ruc = $user->ruc;
        $datos = $request->validate([
            'tipo' => ['required', Rule::in($actual ? [$actual->tipo] : [VentaGuardada::ESPERA, VentaGuardada::COTIZACION])],
            'nombre' => 'nullable|string|max:100',
            'contenido' => 'required|array',
            'contenido.tipo' => ['nullable', Rule::in(TipoComprobante::codigos())],
            'contenido.cliente' => 'nullable|array',
            'contenido.cliente.*' => 'nullable|string|max:150',
            'contenido.descuento_global' => 'nullable|numeric|min:0|max:9999999',
            'contenido.lineas' => 'required|array|min:1|max:200',
            'contenido.lineas.*.cod_articulo' => 'required|integer|distinct',
            'contenido.lineas.*.cantidad' => 'required|numeric|decimal:0,4|gt:0|max:999999',
            'contenido.lineas.*.precio_unitario' => 'required|numeric|min:0|max:9999999',
            'contenido.lineas.*.precio_editado' => 'nullable|boolean',
            'contenido.lineas.*.descuento' => 'nullable|numeric|min:0|max:9999999',
            'vence' => 'nullable|date_format:Y-m-d|after_or_equal:today|before:+1 year',
            'pin' => 'nullable|string|max:6',
        ], [
            'contenido.lineas.required' => 'Agrega al menos un producto.',
            'vence.*' => 'La fecha de vencimiento no es válida.',
        ]);

        $lineas = array_map(fn ($l) => [
            'cod_articulo' => (int) $l['cod_articulo'],
            'cantidad' => (float) $l['cantidad'],
            'precio_unitario' => round((float) $l['precio_unitario'], 4),
            'precio_editado' => (bool) ($l['precio_editado'] ?? false),
            'descuento' => round((float) ($l['descuento'] ?? 0), 2),
        ], array_values($datos['contenido']['lineas']));
        $articulos = DB::table('articulos')->where('ruc', $ruc)->where('estado', 1)->whereIn('codarticulo', array_column($lineas, 'cod_articulo'))
            ->get(['codarticulo', 'nombrearticulo', 'codfamilia'])->keyBy('codarticulo')->all();
        foreach ($lineas as $i => $l) {
            if (! isset($articulos[$l['cod_articulo']])) {
                throw ValidationException::withMessages(["contenido.lineas.{$i}.cod_articulo" => 'Un producto ya no está disponible. Quítalo de la venta.']);
            }
        }

        $caja = CajaTurno::abiertoDe($user->id, $ruc)?->caja ?? new Caja(['ruc' => $ruc]);
        $global = round((float) ($datos['contenido']['descuento_global'] ?? 0), 2);
        $esCotizacion = $datos['tipo'] === VentaGuardada::COTIZACION;
        $motivos = [];
        if ($esCotizacion) {
            // Al modificarla se evalúa como nueva: lo ya aprobado no aprueba más cantidad ni más plazo.
            $reglas = ReglasVenta::evaluar($user, $caja, $lineas, $global, $articulos);
            $vence = $datos['vence'] ?? now()->addDays(7)->toDateString();
            $motivos = array_map(fn ($m) => [...$m, 'detalle' => "{$m['detalle']}, en cotización hasta el ".date('d/m/Y', strtotime($vence))], $reglas['motivos']);
            if ($vence > now()->addDays(self::DIAS_SIN_PERMISO)->toDateString()) {
                $motivos[] = ['tipo' => 'cotizacion', 'detalle' => 'Cotización de S/ '.number_format($reglas['calculo']['total'], 2).' con precios fijos hasta el '.date('d/m/Y', strtotime($vence))];
            }
            // La promoción de hoy queda fija como descuento: puede terminar antes que la cotización.
            foreach ($reglas['calculo']['lineas'] as $i => $c) {
                if ($c['descuento_promocion'] > 0) {
                    $lineas[$i]['descuento'] = $c['descuento_promocion'];
                    $lineas[$i]['promocion'] = $c['promocion'];
                }
            }
            $total = $reglas['calculo']['total'];
        } else {
            $total = \App\Support\DescuentosVenta::calcular(array_map(fn ($l) => [
                'cod_articulo' => $l['cod_articulo'], 'codfamilia' => $articulos[$l['cod_articulo']]->codfamilia,
                'cantidad' => $l['cantidad'], 'precio' => $l['precio_unitario'], 'descuento' => $l['descuento'],
            ], $lineas), $global, \App\Models\Promocion::vigentesDe($ruc)->all())['total'];
        }
        $autorizadoPor = $motivos ? Autorizador::exigir($user, array_column($motivos, 'detalle'), $request->pin) : null;

        $lineas = array_map(fn ($l) => $l + ['nombre' => $articulos[$l['cod_articulo']]->nombrearticulo], $lineas);
        $campos = [
            'nombre' => trim((string) ($datos['nombre'] ?? '')) ?: null,
            'contenido' => [
                'tipo' => $datos['contenido']['tipo'] ?? null,
                'cliente' => $datos['contenido']['cliente'] ?? null,
                'descuento_global' => $global,
                'lineas' => $lineas,
            ],
            'total' => $total,
            'vence' => $esCotizacion ? $vence : null,
        ];

        return DB::transaction(function () use ($user, $ruc, $datos, $actual, $caja, $campos, $motivos, $autorizadoPor, $esCotizacion) {
            if ($actual) {
                $g = VentaGuardada::whereKey($actual->id)->where('estado', VentaGuardada::ABIERTA)->lockForUpdate()->first()
                    ?? throw ValidationException::withMessages(['general' => 'Esta venta guardada ya se cobró o se descartó en otra caja.']);
                $g->update($campos);
            } else {
                if ($esCotizacion) {
                    // El correlativo se reparte de uno en uno por empresa.
                    DB::table('empresas')->where('ruc', $ruc)->lockForUpdate()->first();
                    $campos['numero'] = 1 + (int) VentaGuardada::where('ruc', $ruc)->where('tipo', VentaGuardada::COTIZACION)->max('numero');
                }
                $g = VentaGuardada::create([...$campos, 'ruc' => $ruc, 'tipo' => $datos['tipo'], 'user_id' => $user->id, 'caja_id' => $caja->id]);
            }
            foreach ($motivos as $m) {
                Autorizador::registrar($user, $autorizadoPor, $m['tipo'], $m['detalle'], "Cotización {$g->numero}");
            }

            return $g->load('user:id,name');
        });
    }

    private function buscar(Request $request, int $id): VentaGuardada
    {
        return VentaGuardada::with('user:id,name')->where('ruc', $request->user()->ruc)->where('estado', VentaGuardada::ABIERTA)->findOrFail($id);
    }

    private function formato(VentaGuardada $g): array
    {
        return [
            'id' => $g->id,
            'tipo' => $g->tipo,
            'numero' => $g->numero,
            'nombre' => $g->nombre ?: (($g->contenido['cliente']['cliente_nombre'] ?? '') ?: null),
            'total' => $g->total,
            'vence' => $g->vence?->toDateString(),
            'vencida' => $g->vencida(),
            'usuario' => $g->user?->name,
            'creada_en' => $g->created_at?->toIso8601String(),
            'items' => count($g->contenido['lineas'] ?? []),
        ];
    }
}
