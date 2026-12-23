<?php

namespace App\Http\Controllers;

use App\Models\Caja;
use App\Models\CajaTurno;
use App\Models\Empresa;
use App\Models\User;
use App\Services\ReversoVenta;
use App\Support\MontoEnLetras;
use App\Support\TenantContext;
use App\Support\TipoComprobante;
use Illuminate\Contracts\View\View;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/** Tickets para impresora térmica de 80 o 58 mm: venta y devolución. `auto=1` imprime al abrir. */
class TicketController extends Controller
{
    // GET /ventas/{cod}/{serie}/{numero}/ticket?ancho=80|58&auto=1&copia=1
    public function venta(Request $request, string $cod, string $serie, string $numero): View
    {
        $venta = ReversoVenta::buscar((string) $request->user()->ruc, $cod, $serie, $numero);
        abort_if(! $venta, 404);

        $turno = ReversoVenta::turnoDe($venta);
        $pagos = ReversoVenta::pagos($venta);
        $anulada = ReversoVenta::estaAnulada($venta);

        return view('ventas.ticket', [
            ...$this->comun($request, $turno?->caja),
            'venta' => $venta,
            'titulo' => match ($venta->COD_DOCUMENTO) {
                TipoComprobante::FACTURA => 'FACTURA',
                TipoComprobante::BOLETA => 'BOLETA DE VENTA',
                TipoComprobante::TICKET => 'TICKET DE VENTA',
                default => 'COMPROBANTE DE VENTA',
            },
            'referencia' => ReversoVenta::referencia($venta),
            'direccion' => collect([$venta->DIRECCIONSUCURSAL, $venta->DISTRITOSUCURSAL, $venta->PROVINCIASUCURSAL, $venta->DEPARTAMENTOSUCURSAL])
                ->map(fn ($d) => trim((string) $d))->filter()->unique(fn ($d) => mb_strtoupper($d))->implode(', '),
            'fecha' => $this->fecha($venta->FEMI_VENTA, $venta->HORAEMISION),
            'caja' => $turno?->caja?->nombre,
            'lineas' => ReversoVenta::lineas($venta),
            'pagos' => $pagos->where('monto', '>', 0),
            'cuenta' => ReversoVenta::cuenta($venta),
            'letras' => MontoEnLetras::soles($venta->TOTAL_VENTA ?? 0),
            'anulada' => $anulada,
            'motivoAnulacion' => $anulada ? DB::table('ventas_anuladas')->where('ruc', $venta->RUCEMPRESA)->where('cod_documento', $venta->COD_DOCUMENTO)
                ->where('serie', $venta->SERI_VENTA)->where('numero', $venta->NUME_VENTA)->value('motivo') : null,
            'devoluciones' => ReversoVenta::devoluciones($venta),
            // Aún no hay envío a SUNAT: el papel no puede pasar por comprobante electrónico.
            'nota' => match (true) {
                ! in_array($venta->COD_DOCUMENTO, [TipoComprobante::FACTURA, TipoComprobante::BOLETA], true) => null,
                // Sin turno de caja es una venta del sistema de escritorio: no sabemos si aquel la envió.
                $anulada || filled($venta->ESTADOENVIOSUNAT) || blank($venta->cierre_caja) => 'Comprobante interno',
                default => 'Comprobante interno, pendiente de envío a SUNAT',
            },
        ]);
    }

    // GET /devoluciones/{id}/ticket?ancho=80|58&auto=1&copia=1
    public function devolucion(Request $request, string $id): View
    {
        $devolucion = ctype_digit($id) && strlen($id) < 19
            ? DB::table('devoluciones')->where('ruc', $request->user()->ruc)->where('id', (int) $id)->first() : null;
        abort_if(! $devolucion, 404);
        $venta = ReversoVenta::buscar($devolucion->ruc, $devolucion->cod_documento, $devolucion->serie, $devolucion->numero_venta);
        abort_if(! $venta, 404);
        $nombres = ReversoVenta::lineas($venta)->keyBy('item');

        return view('ventas.devolucion', [
            ...$this->comun($request, CajaTurno::find($devolucion->caja_turno_id)?->caja),
            'devolucion' => $devolucion,
            'venta' => $venta,
            'comprobante' => TipoComprobante::nombre($venta->COD_DOCUMENTO).' '.ReversoVenta::referencia($venta),
            'fecha' => Carbon::parse($devolucion->created_at)->format('d/m/Y H:i'),
            'items' => DB::table('devolucion_detalle')->where('devolucion_id', $devolucion->id)->orderBy('item')->get()
                ->map(fn ($i) => (object) ['nombre' => $nombres->get($i->item)?->nombre ?? 'Artículo', 'cantidad' => (float) $i->cantidad, 'monto' => (float) $i->monto]),
            'forma' => $devolucion->forma_pago_id ? (ReversoVenta::formasDeDevolucion()->firstWhere('id', (int) $devolucion->forma_pago_id)['descripcion'] ?? 'Dinero') : null,
            'reembolso' => round((float) $devolucion->total - (float) $devolucion->aplicado_credito, 2),
            'por' => User::whereKey($devolucion->user_id)->value('name'),
            'autoriza' => $devolucion->autorizado_por != $devolucion->user_id ? User::whereKey($devolucion->autorizado_por)->value('name') : null,
            'letras' => MontoEnLetras::soles($devolucion->total),
        ]);
    }

    /** Ancho del papel: el pedido, o el de la caja desde la que se imprime, o el de la caja que vendió. */
    private function comun(Request $request, ?Caja $cajaOriginal): array
    {
        $user = $request->user();
        $ancho = (int) ($request->query('ancho')
            ?: (CajaTurno::abiertoDe($user->id, $user->ruc)?->caja ?? $cajaOriginal)?->ancho_ticket);
        $empresa = app(TenantContext::class)->empresa() ?? Empresa::where('ruc', $user->ruc)->first();

        return [
            'empresa' => $empresa,
            'ancho' => $ancho === 58 ? 58 : 80,
            'auto' => $request->boolean('auto'),
            'copia' => $request->boolean('copia'),
        ];
    }

    /** La fecha es texto y en ventas antiguas puede faltar o venir con otra forma. */
    private function fecha(?string $fecha, ?string $hora): string
    {
        $dia = preg_match('/^(\d{4})-(\d{2})-(\d{2})/', (string) $fecha, $m) ? "{$m[3]}/{$m[2]}/{$m[1]}" : trim((string) $fecha);

        return trim($dia.' '.substr(trim((string) $hora), 0, 5));
    }
}
