@extends('ventas.papel')
@php
    use App\Services\ReversoVenta;
    $s = fn ($n) => number_format((float) $n, 2);
    $bruto = $lineas->sum('bruto') / 100;
    $descuento = max(0, round($bruto - (float) $venta->TOTAL_VENTA, 2));
@endphp
@section('titulo', $titulo.' '.$referencia)
@section('cuerpo')
    <div class="c">
        <h2>{{ $titulo }}</h2>
        <h2>{{ $referencia }}</h2>
        @if ($copia)<p class="b">REIMPRESIÓN</p>@endif
    </div>
    @if ($anulada)
        <div class="sello"><strong>ANULADA</strong>@if ($motivoAnulacion){{ $motivoAnulacion }}@endif</div>
    @endif
    <div class="raya"></div>
    @if ($fecha)<div class="f texto"><span>Fecha</span><span>{{ $fecha }}</span></div>@endif
    @if ($caja)<div class="f texto"><span>Caja</span><span>{{ $caja }}</span></div>@endif
    @if ($venta->CREA_USUARIO)<div class="f texto"><span>Atendió</span><span>{{ $venta->CREA_USUARIO }}</span></div>@endif
    <div class="f texto"><span>Cliente</span><span>{{ $venta->RAZONSOCIALCLI ?: 'CLIENTES VARIOS' }}</span></div>
    @if (trim((string) $venta->NUMERODOCUMENTOCLI, ' -') !== '')
        <div class="f texto"><span>{{ $venta->TIPODOCUMENTOCLI && ! is_numeric($venta->TIPODOCUMENTOCLI) ? $venta->TIPODOCUMENTOCLI : (strlen($venta->NUMERODOCUMENTOCLI) === 11 ? 'RUC' : (strlen($venta->NUMERODOCUMENTOCLI) === 8 ? 'DNI' : 'Documento')) }}</span><span>{{ $venta->NUMERODOCUMENTOCLI }}</span></div>
    @endif
    @if ($venta->DIRECCIONCLI)<div class="f texto"><span>Dirección</span><span>{{ $venta->DIRECCIONCLI }}</span></div>@endif
    <div class="raya"></div>

    @foreach ($lineas as $l)
        <div class="linea">
            <p>{{ $l->nombre }}</p>
            <div class="f sangria"><span>{{ ReversoVenta::cantidad($l->cantidad) }} x {{ $s($l->precio) }}</span><span>{{ $s($l->bruto / 100) }}</span></div>
            @if ($l->precio_lista !== null && round($l->precio_lista, 2) > round($l->precio, 2))
                <p class="sangria">Precio normal {{ $s($l->precio_lista) }}</p>
            @endif
            @if ($l->bruto > $l->neto)
                <div class="f sangria"><span>{{ $l->promocion ?: 'Descuento' }}</span><span>-{{ $s(($l->bruto - $l->neto) / 100) }}</span></div>
            @endif
        </div>
    @endforeach
    @if ($lineas->isEmpty())<p>Sin detalle de productos</p>@endif
    <div class="raya"></div>

    @if ($descuento > 0 && $lineas->isNotEmpty())
        <div class="f"><span>Subtotal</span><span>{{ $s($bruto) }}</span></div>
        <div class="f"><span>Descuento</span><span>-{{ $s($descuento) }}</span></div>
    @endif
    @if ($venta->TNETO_VENTA !== null)<div class="f"><span>Op. gravada</span><span>{{ $s($venta->TNETO_VENTA) }}</span></div>@endif
    @if ((float) ($venta->TEXON_VENTA ?? 0) > 0)<div class="f"><span>Op. exonerada</span><span>{{ $s($venta->TEXON_VENTA) }}</span></div>@endif
    @if ((float) ($venta->TINA_VENTA ?? 0) > 0)<div class="f"><span>Op. inafecta</span><span>{{ $s($venta->TINA_VENTA) }}</span></div>@endif
    @if ($venta->IMPU_VENTA !== null)<div class="f"><span>IGV</span><span>{{ $s($venta->IMPU_VENTA) }}</span></div>@endif
    <div class="f total"><span>TOTAL</span><span>S/ {{ $s($venta->TOTAL_VENTA) }}</span></div>
    <p>SON: {{ $letras }}</p>

    @if ($pagos->isNotEmpty() || $cuenta)
        <div class="raya"></div>
        @php $vuelto = (float) $venta->VUEL_VENTA; $conVuelto = $vuelto > 0 ? $pagos->where('efectivo', true)->keys()->last() : null; @endphp
        @foreach ($pagos as $i => $p)
            {{-- Se guarda el efectivo sin el vuelto; al cliente se le muestra lo que entregó. --}}
            <div class="f"><span>{{ $p->forma }}{{ $p->referencia ? " ({$p->referencia})" : '' }}</span><span>{{ $s($p->monto + ($i === $conVuelto ? $vuelto : 0)) }}</span></div>
        @endforeach
        @if ($vuelto > 0)<div class="f b"><span>Vuelto</span><span>{{ $s($vuelto) }}</span></div>@endif
        @if ($cuenta)<div class="f b"><span>Crédito, vence el</span><span>{{ \Illuminate\Support\Carbon::parse($cuenta->vence)->format('d/m/Y') }}</span></div>@endif
    @endif
    @foreach ($devoluciones as $d)
        @if ($loop->first)<div class="raya"></div>@endif
        <div class="f"><span>Devolución {{ $d->numero }} del {{ \Illuminate\Support\Carbon::parse($d->created_at)->format('d/m/Y') }}</span><span>-{{ $s($d->total) }}</span></div>
    @endforeach
    <div class="raya"></div>
    @unless ($anulada)<p class="c">Gracias por su compra</p>@endunless
    @if ($nota)<p class="c">{{ $nota }}</p>@endif
@endsection
