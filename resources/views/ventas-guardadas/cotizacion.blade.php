@php
    $c = $cotizacion->contenido;
    $s = fn ($n) => number_format((float) $n, 2);
    $cant = fn ($n) => rtrim(rtrim(number_format((float) $n, 4, '.', ''), '0'), '.');
    $global = (float) ($c['descuento_global'] ?? 0);
@endphp
<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Cotización {{ $cotizacion->numero }}</title>
    <style>
        @page { size: A4; margin: 16mm; }
        body { max-width: 178mm; margin: 0 auto; padding: 16px; font: 14px/1.5 Arial, Helvetica, sans-serif; color: #0f172a; }
        header { display: flex; justify-content: space-between; gap: 24px; border-bottom: 2px solid #0f172a; padding-bottom: 12px; }
        h1, h2, p { margin: 0; } h1 { font-size: 20px; } h2 { font-size: 18px; text-align: right; }
        .datos { display: flex; justify-content: space-between; gap: 24px; margin: 18px 0; }
        table { width: 100%; border-collapse: collapse; } th { background: #0f172a; color: #fff; text-align: left; font-size: 13px; }
        th, td { padding: 8px 10px; border-bottom: 1px solid #cbd5e1; vertical-align: top; } .n { text-align: right; white-space: nowrap; }
        small { color: #475569; } .total td { border: 0; padding: 4px 10px; } .total .g td { font-size: 18px; font-weight: bold; border-top: 2px solid #0f172a; }
        .nota { margin-top: 24px; color: #475569; font-size: 13px; }
        button { padding: 12px 22px; font-size: 15px; background: #1f5ae0; color: #fff; border: 0; border-radius: 8px; margin-bottom: 16px; }
        @media print { button { display: none; } body { padding: 0; } th { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
    </style>
</head>
<body>
    <button onclick="window.print()">Imprimir</button>
    <header>
        <div><h1>{{ $empresa?->nombre }}</h1><p>RUC {{ $empresa?->ruc }}</p><p>{{ $empresa?->direccion }}</p><p>{{ $empresa?->telefono }}</p></div>
        <div><h2>COTIZACIÓN N.º {{ str_pad($cotizacion->numero, 6, '0', STR_PAD_LEFT) }}</h2><p class="n">{{ $cotizacion->updated_at->format('d/m/Y') }}</p></div>
    </header>
    <div class="datos">
        <div><small>Cliente</small><p>{{ ($c['cliente']['cliente_nombre'] ?? '') ?: ($cotizacion->nombre ?: 'Cliente') }}</p><p>{{ $c['cliente']['cliente_documento'] ?? '' }}</p></div>
        <div><small>Válida hasta</small><p>{{ $cotizacion->vence?->format('d/m/Y') }}</p></div>
        <div><small>Atendió</small><p>{{ $cotizacion->user?->name }}</p></div>
    </div>
    <table>
        <thead><tr><th>Producto</th><th class="n">Cant.</th><th class="n">Precio</th><th class="n">Desc.</th><th class="n">Importe</th></tr></thead>
        <tbody>
            @foreach ($c['lineas'] as $l)
                @php $bruto = \App\Support\DescuentosVenta::centimos($l['cantidad'] * $l['precio_unitario']) / 100; @endphp
                <tr>
                    <td>{{ $l['nombre'] }}@if (! empty($l['promocion']))<br><small>{{ $l['promocion'] }}</small>@endif</td>
                    <td class="n">{{ $cant($l['cantidad']) }}</td><td class="n">{{ $s($l['precio_unitario']) }}</td>
                    <td class="n">{{ $l['descuento'] > 0 ? '−'.$s($l['descuento']) : '' }}</td><td class="n">{{ $s($bruto - $l['descuento']) }}</td>
                </tr>
            @endforeach
        </tbody>
    </table>
    <table class="total">
        @if ($global > 0)<tr><td class="n">Descuento</td><td class="n" style="width:110px">− S/ {{ $s($global) }}</td></tr>@endif
        <tr class="g"><td class="n">Total</td><td class="n" style="width:110px">S/ {{ $s($cotizacion->total) }}</td></tr>
    </table>
    <p class="nota">Precios en soles, con IGV incluido. Sujeto a disponibilidad de stock. Este documento no es un comprobante de pago.</p>
</body>
</html>
