@extends('ventas.papel')
@php
    use App\Services\ReversoVenta;
    $s = fn ($n) => number_format((float) $n, 2);
@endphp
@section('titulo', "Devolución {$devolucion->numero}")
@section('cuerpo')
    <div class="c">
        <h2>DEVOLUCIÓN {{ $devolucion->numero }}</h2>
        @if ($copia)<p class="b">REIMPRESIÓN</p>@endif
    </div>
    <div class="raya"></div>
    <div class="f texto"><span>Fecha</span><span>{{ $fecha }}</span></div>
    <div class="f texto"><span>De la venta</span><span>{{ $comprobante }}</span></div>
    <div class="f texto"><span>Cliente</span><span>{{ $venta->RAZONSOCIALCLI ?: 'CLIENTES VARIOS' }}</span></div>
    @if ($por)<div class="f texto"><span>Atendió</span><span>{{ $por }}</span></div>@endif
    @if ($autoriza)<div class="f texto"><span>Autorizó</span><span>{{ $autoriza }}</span></div>@endif
    <div class="raya"></div>
    @foreach ($items as $i)
        <div class="linea">
            <p>{{ $i->nombre }}</p>
            <div class="f sangria"><span>Cantidad {{ ReversoVenta::cantidad($i->cantidad) }}</span><span>{{ $s($i->monto) }}</span></div>
        </div>
    @endforeach
    <div class="raya"></div>
    <div class="f total"><span>TOTAL</span><span>S/ {{ $s($devolucion->total) }}</span></div>
    <p>SON: {{ $letras }}</p>
    @if ((float) $devolucion->aplicado_credito > 0)<div class="f"><span>Descontado de su deuda</span><span>{{ $s($devolucion->aplicado_credito) }}</span></div>@endif
    @if ($reembolso > 0)<div class="f b"><span>Devuelto en {{ mb_strtolower($forma) }}</span><span>{{ $s($reembolso) }}</span></div>@endif
    <p style="margin-top: 2mm">Motivo: {{ $devolucion->motivo }}</p>
    <p class="firma">Firma del cliente</p>
    <p class="c" style="margin-top: 3mm">Documento interno. No es una nota de crédito.</p>
@endsection
