@php
    $s = fn ($n) => 'S/ '.number_format((float) $n, 2);
    $f = fn ($iso) => $iso ? \Illuminate\Support\Carbon::parse($iso)->setTimezone(config('app.timezone'))->format('d/m/Y H:i') : '—';
    $r = $turno['resumen'];
@endphp
<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <title>Turno {{ $turno['id'] }}</title>
    <style>
        @page { size: {{ $ancho }}mm auto; margin: {{ $ancho === 58 ? 2 : 3 }}mm; }
        body { width: {{ $ancho === 58 ? 52 : 74 }}mm; margin: 0 auto; font: {{ $ancho === 58 ? 11 : 12 }}px/1.45 Arial, Helvetica, sans-serif; color: #000; }
        h1 { font-size: 15px; text-align: center; margin: 0; }
        h2 { font-size: 12px; margin: 8px 0 2px; border-bottom: 1px dashed #000; }
        p { margin: 0; } .c { text-align: center; }
        table { width: 100%; border-collapse: collapse; }
        td { padding: 1px 0; vertical-align: top; } td:last-child { text-align: right; white-space: nowrap; padding-left: 6px; }
        .t td { font-weight: bold; border-top: 1px solid #000; }
        .firma { margin-top: 38px; border-top: 1px solid #000; text-align: center; }
        button { display: block; margin: 12px auto; padding: 10px 20px; font-size: 14px; }
        @media print { button { display: none; } }
    </style>
</head>
<body onload="window.print()">
    <button onclick="window.print()">Imprimir</button>
    <h1>{{ $empresa?->nombre }}</h1>
    <p class="c">RUC {{ $empresa?->ruc }}</p>
    <h2>{{ $turno['estado'] === 'cerrado' ? 'CIERRE DE CAJA' : 'ARQUEO PARCIAL' }}</h2>
    <table>
        <tr><td>Caja</td><td>{{ $turno['caja']['nombre'] ?? '—' }}</td></tr>
        <tr><td>Turno</td><td>{{ $turno['id'] }}</td></tr>
        <tr><td>Cajero</td><td>{{ $turno['cajero'] }}</td></tr>
        <tr><td>Apertura</td><td>{{ $f($turno['abierto_en']) }}</td></tr>
        <tr><td>Cierre</td><td>{{ $f($turno['cerrado_en']) }}</td></tr>
        @if ($turno['cerrado_por'])<tr><td>Cerrado por</td><td>{{ $turno['cerrado_por'] }}</td></tr>@endif
    </table>
    @unless ($turno['a_ciegas'])
        <h2>VENTAS</h2>
        <table>
            @foreach ($r['formas'] ?? [] as $forma)
                @if ($forma['monto'] > 0)<tr><td>{{ $forma['descripcion'] }}{{ ! empty($forma['credito']) ? ' por cobrar' : '' }} ({{ $forma['operaciones'] }})</td><td>{{ $s($forma['monto']) }}</td></tr>@endif
            @endforeach
            <tr class="t"><td>Total ({{ $r['ventas'] ?? 0 }})</td><td>{{ $s($r['total'] ?? 0) }}</td></tr>
        </table>
        {{-- Los turnos cerrados antes de existir el crédito no traen cobranzas. --}}
        @if (! empty($r['cobranzas']))
            <h2>DEUDAS COBRADAS</h2>
            <table>
                @foreach ($r['cobranzas'] as $forma)
                    <tr><td>{{ $forma['descripcion'] }} ({{ $forma['operaciones'] }})</td><td>{{ $s($forma['monto']) }}</td></tr>
                @endforeach
                <tr class="t"><td>Total</td><td>{{ $s(array_sum(array_column($r['cobranzas'], 'monto'))) }}</td></tr>
            </table>
        @endif
        @if (! empty($r['devoluciones']))
            <h2>DEVUELTO A CLIENTES</h2>
            <table>
                @foreach ($r['devoluciones'] as $forma)
                    <tr><td>{{ $forma['descripcion'] }} ({{ $forma['operaciones'] }})</td><td>{{ $s($forma['monto']) }}</td></tr>
                @endforeach
            </table>
        @endif
    @endunless
    @if (! empty($r['movimientos']))
        <h2>INGRESOS Y RETIROS</h2>
        <table>
            @foreach ($r['movimientos'] as $m)
                <tr><td>{{ $m['motivo'] }}</td><td>{{ $m['tipo'] === 'retiro' ? '−' : '+' }} {{ $s($m['monto']) }}</td></tr>
            @endforeach
        </table>
    @endif
    <h2>EFECTIVO</h2>
    <table>
        <tr><td>Apertura</td><td>{{ $s($turno['monto_apertura']) }}</td></tr>
        @unless ($turno['a_ciegas'])
            <tr><td>+ Ventas en efectivo</td><td>{{ $s($r['efectivo_ventas'] ?? 0) }}</td></tr>
            @if (($r['cobranzas_efectivo'] ?? 0) > 0)<tr><td>+ Deudas cobradas en efectivo</td><td>{{ $s($r['cobranzas_efectivo']) }}</td></tr>@endif
            <tr><td>+ Ingresos</td><td>{{ $s($r['ingresos'] ?? 0) }}</td></tr>
            <tr><td>− Retiros</td><td>{{ $s($r['retiros'] ?? 0) }}</td></tr>
            <tr class="t"><td>Esperado</td><td>{{ $s($turno['efectivo_esperado']) }}</td></tr>
        @endunless
        @if ($turno['efectivo_contado'] !== null)
            <tr><td>Contado</td><td>{{ $s($turno['efectivo_contado']) }}</td></tr>
        @endif
        @if ($turno['diferencia'] !== null)
            <tr class="t"><td>{{ $turno['diferencia'] == 0 ? 'Cuadrado' : ($turno['diferencia'] < 0 ? 'Faltante' : 'Sobrante') }}</td><td>{{ $s(abs($turno['diferencia'])) }}</td></tr>
        @endif
    </table>
    @if ($turno['denominaciones'])
        <h2>CONTEO</h2>
        <table>
            @foreach ($turno['denominaciones'] as $valor => $cantidad)
                <tr><td>{{ $s($valor) }} × {{ $cantidad }}</td><td>{{ $s($valor * $cantidad) }}</td></tr>
            @endforeach
        </table>
    @endif
    @if ($turno['observacion'])<h2>OBSERVACIÓN</h2><p>{{ $turno['observacion'] }}</p>@endif
    <p class="firma">Firma del cajero</p>
</body>
</html>
