<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CajaTurno;
use App\Models\User;
use App\Services\ReversoVenta;
use App\Support\TipoComprobante;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/** Anular ventas y registrar devoluciones. Las reglas viven en App\Services\ReversoVenta. */
class AnulacionController extends Controller
{
    // GET /api/ventas/devueltas → {"03|B900|205": 12.5}: lo devuelto de cada venta, para el listado
    public function devueltas(Request $request): JsonResponse
    {
        $filas = DB::table('devoluciones')->where('ruc', $request->user()->ruc)
            ->groupBy('cod_documento', 'serie', 'numero_venta')
            ->selectRaw('cod_documento, serie, numero_venta, SUM(total) as total')->get();

        return response()->json((object) $filas->mapWithKeys(fn ($f) => ["{$f->cod_documento}|{$f->serie}|{$f->numero_venta}" => round((float) $f->total, 2)])->all());
    }

    // GET /api/ventas/{cod}/{serie}/{numero}/estado
    public function estado(Request $request, string $cod, string $serie, string $numero): JsonResponse
    {
        $user = $request->user();
        $venta = $this->venta($user, $cod, $serie, $numero);
        $lineas = ReversoVenta::lineas($venta);
        $cuenta = ReversoVenta::cuenta($venta);
        $noAnulable = ReversoVenta::motivoNoAnulable($venta, $cuenta);
        $noRetornable = ReversoVenta::motivoNoRetornable($venta, $lineas);
        $efectivo = ReversoVenta::efectivoDe($venta, $cuenta);

        return response()->json([
            'anulada' => $this->anulacion($venta),
            'devoluciones' => $this->devoluciones($venta, $lineas),
            'pagos_credito' => ReversoVenta::cobrado($cuenta),
            'puede_anular' => $noAnulable === null,
            'motivo_bloqueo' => $noAnulable,
            'puede_devolver' => $noRetornable === null,
            'motivo_no_devolver' => $noRetornable,
            'credito' => $cuenta ? ['monto' => (float) $cuenta->monto, 'saldo' => (float) $cuenta->saldo, 'vence' => $cuenta->vence, 'estado' => $cuenta->estado] : null,
            'efectivo' => $efectivo,
            // Si el turno de la venta ya cerró, el efectivo sale de la caja de quien la anula.
            'exige_turno' => $efectivo > 0 && ReversoVenta::turnoDe($venta)?->estado !== CajaTurno::ABIERTO,
            'tiene_turno' => CajaTurno::abiertoDe($user->id, $user->ruc) !== null,
            'repone_stock' => ReversoVenta::almacenDe($venta) !== null,
            'administra' => $user->administraEmpresaActiva(),
            'formas_pago' => ReversoVenta::formasDeDevolucion()->values(),
            'pagos' => ReversoVenta::pagos($venta)->values(),
            'lineas' => $lineas->map(fn ($l) => [
                'item' => $l->item, 'nombre' => $l->nombre, 'unidad' => $l->unidad, 'cantidad' => $l->cantidad, 'devuelto' => $l->devuelto,
                'precio' => $l->precio, 'precio_lista' => $l->precio_lista, 'promocion' => $l->promocion,
                'descuento' => max(0, $l->bruto - $l->neto) / 100, 'importe' => $l->neto / 100, 'monto_devuelto' => $l->monto_devuelto / 100,
                'importe_unitario_neto' => $l->cantidad > 0 ? round($l->neto / 100 / $l->cantidad, 4) : 0,
            ])->values(),
        ]);
    }

    // POST /api/ventas/anular { cod_documento, serie, numero, motivo, pin? }
    public function anular(Request $request): JsonResponse
    {
        $datos = $this->validar($request);
        $venta = $this->venta($request->user(), $datos['cod_documento'], $datos['serie'], $datos['numero']);
        $r = ReversoVenta::anular($request->user(), $venta, $datos['motivo'], $datos['pin'] ?? null);

        return response()->json([
            'message' => TipoComprobante::nombre($venta->COD_DOCUMENTO).' '.ReversoVenta::referencia($venta).' anulada',
            'anulada' => $this->anulacion($this->venta($request->user(), $datos['cod_documento'], $datos['serie'], $datos['numero'])),
            'avisos' => $r['avisos'],
        ]);
    }

    // POST /api/ventas/devolver { cod_documento, serie, numero, motivo, forma_pago_id, items: [{item, cantidad}], clave, pin? }
    public function devolver(Request $request): JsonResponse
    {
        $datos = $this->validar($request, [
            'forma_pago_id' => 'nullable|integer',
            'items' => 'required|array|min:1|max:200',
            'items.*.item' => 'required|integer|distinct',
            'items.*.cantidad' => 'required|numeric|min:0.0001|max:999999',
            'clave' => 'required|string|max:40',
        ]);
        $venta = $this->venta($request->user(), $datos['cod_documento'], $datos['serie'], $datos['numero']);
        $r = ReversoVenta::devolver($request->user(), $venta, $datos);
        $devolucion = collect($this->devoluciones($venta, ReversoVenta::lineas($venta)))->firstWhere('id', $r['id']);

        return response()->json([
            'message' => "Devolución {$devolucion['numero']} registrada",
            'devolucion' => $devolucion,
            'avisos' => $r['avisos'],
        ], $r['repetida'] ? 200 : 201);
    }

    // ------------------------------------------------------------------------

    private function validar(Request $request, array $reglas = []): array
    {
        $request->merge(['motivo' => trim(preg_replace('/\s+/u', ' ', (string) $request->motivo))]);

        return $request->validate([
            'cod_documento' => 'required|string|max:2',
            'serie' => 'required|string|max:20',
            'numero' => 'required|string|max:20',
            'motivo' => 'required|string|min:3|max:200',
            'pin' => 'nullable|string|max:10',
            ...$reglas,
        ], [
            'motivo.required' => 'Escribe el motivo.',
            'motivo.min' => 'Escribe un motivo más claro.',
            'motivo.max' => 'Máximo 200 caracteres.',
            'items.required' => 'Elige qué se devuelve.',
            'items.min' => 'Elige qué se devuelve.',
            'items.*.item.distinct' => 'Hay un producto repetido.',
            'items.*.cantidad.*' => 'Revisa la cantidad.',
        ]);
    }

    private function venta(User $user, string $cod, string $serie, string $numero): object
    {
        $venta = ReversoVenta::buscar((string) $user->ruc, $cod, $serie, $numero);
        abort_if(! $venta, 404, 'Esa venta no existe.');

        return $venta;
    }

    private function anulacion(object $venta): ?array
    {
        if (! ReversoVenta::estaAnulada($venta)) {
            return null;
        }
        $a = DB::table('ventas_anuladas as a')->leftJoin('users as u', 'u.id', '=', 'a.user_id')->leftJoin('users as z', 'z.id', '=', 'a.autorizado_por')
            ->where('a.ruc', $venta->RUCEMPRESA)->where('a.cod_documento', $venta->COD_DOCUMENTO)->where('a.serie', $venta->SERI_VENTA)->where('a.numero', $venta->NUME_VENTA)
            ->first(['a.motivo', 'a.efectivo_devuelto', 'a.created_at', 'u.name as por', 'z.name as autorizado_por']);

        // Sin fila: la anuló otro sistema.
        return [
            'motivo' => $a?->motivo, 'por' => $a?->por, 'autorizado_por' => $a?->autorizado_por,
            'fecha' => $a ? \Illuminate\Support\Carbon::parse($a->created_at)->toIso8601String() : null,
            'efectivo_devuelto' => (float) ($a?->efectivo_devuelto ?? 0),
        ];
    }

    private function devoluciones(object $venta, Collection $lineas): array
    {
        $devoluciones = ReversoVenta::devoluciones($venta);
        $detalle = DB::table('devolucion_detalle')->whereIn('devolucion_id', $devoluciones->pluck('id'))->orderBy('item')->get()->groupBy('devolucion_id');
        $personas = User::whereIn('id', $devoluciones->pluck('user_id')->merge($devoluciones->pluck('autorizado_por')))->pluck('name', 'id');
        $formas = DB::table('maestroformapago')->pluck('descripcion', 'codformapago');

        return $devoluciones->map(fn ($d) => [
            'id' => (int) $d->id,
            'numero' => (int) $d->numero,
            'fecha' => \Illuminate\Support\Carbon::parse($d->created_at)->toIso8601String(),
            'motivo' => $d->motivo,
            'por' => $personas[$d->user_id] ?? null,
            'autorizado_por' => $personas[$d->autorizado_por] ?? null,
            'total' => (float) $d->total,
            'aplicado_credito' => (float) $d->aplicado_credito,
            'reembolso' => round((float) $d->total - (float) $d->aplicado_credito, 2),
            'forma_pago' => $d->forma_pago_id ? mb_convert_case(mb_strtolower(trim((string) ($formas[$d->forma_pago_id] ?? ''))), MB_CASE_TITLE) : null,
            'items' => ($detalle[$d->id] ?? collect())->map(fn ($i) => [
                'item' => (int) $i->item, 'nombre' => $lineas->firstWhere('item', (int) $i->item)?->nombre ?? 'Artículo',
                'cantidad' => (float) $i->cantidad, 'monto' => (float) $i->monto,
            ])->values()->all(),
        ])->values()->all();
    }
}
