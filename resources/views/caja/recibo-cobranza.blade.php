@php
    $s = fn ($n) => 'S/ '.number_format((float) $n, 2);
    $f = fn ($iso) => \Illuminate\Support\Carbon::parse($iso)->setTimezone(config('app.timezone'))->format('d/m/Y H:i');
    $chico = $ancho === 58;
@endphp
<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width">
    <title>Recibo {{ $cobranza['id'] }}</title>
    <style>
        @page { size: {{ $ancho }}mm auto; margin: {{ $chico ? 2 : 3 }}mm; }
        body { width: {{ $chico ? 52 : 74 }}mm; margin: 0 auto; font: {{ $chico ? 11 : 12 }}px/1.45 Arial, Helvetica, sans-serif; color: #000; }
        h1 { font-size: 15px; text-align: center; margin: 0; overflow-wrap: anywhere; }
        h2 { font-size: 12px; margin: 8px 0 2px; border-bottom: 1px dashed #000; }
        p { margin: 0; } .c { text-align: center; }
        table { width: 100%; border-collapse: collapse; }
        td { padding: 1px 0; vertical-align: top; overflow-wrap: anywhere; } td:last-child { text-align: right; padding-left: 6px; }
        .t td { font-weight: bold; font-size: 14px; border-top: 1px solid #000; border-bottom: 1px solid #000; padding: 4px 0; }
        .firma { margin-top: 38px; border-top: 1px solid #000; text-align: center; }
        button { display: block; margin: 12px auto; padding: 10px 20px; font-size: 14px; }
        @media print { button { display: none; } }
    </style>
</head>
<body onload="window.print()">
    <button onclick="window.print()">Imprimir</button>
    <h1>{{ $empresa?->nombre }}</h1>
    <p class="c">RUC {{ $empresa?->ruc }}</p>
    <h2>RECIBO DE COBRO N.° {{ $cobranza['id'] }}</h2>
    <table>
        <tr><td>Fecha</td><td>{{ $f($cobranza['fecha']) }}</td></tr>
        <tr><td>Cliente</td><td>{{ $cobranza['cliente'] }}</td></tr>
        @if ($cobranza['documento'])<tr><td>DNI / RUC</td><td>{{ $cobranza['documento'] }}</td></tr>@endif
        <tr><td>Por la venta</td><td>{{ $cobranza['comprobante'] }}</td></tr>
        <tr><td>Pagó con</td><td>{{ $cobranza['forma'] }}</td></tr>
        @if ($cobranza['referencia'])<tr><td>N.° de operación</td><td>{{ $cobranza['referencia'] }}</td></tr>@endif
        <tr class="t"><td>Recibido</td><td>{{ $s($cobranza['monto']) }}</td></tr>
        <tr><td>Saldo al {{ now()->format('d/m/Y H:i') }}</td><td>{{ $s($cobranza['saldo']) }}</td></tr>
        <tr><td>Atendió</td><td>{{ $cobranza['usuario'] }}</td></tr>
    </table>
    <p class="firma">Firma</p>
    <p class="c" style="margin-top:8px">No es comprobante de pago</p>
</body>
</html>
