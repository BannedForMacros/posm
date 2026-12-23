{{-- Papel térmico: solo negro, sin anchos fijos por columna y con la letra que se lee en 58 mm. --}}
<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>@yield('titulo')</title>
    <style>
        {{-- Sin "size": manda el papel configurado en la impresora. Margen 0 quita la fecha y la URL del navegador. --}}
        @page { margin: 0; }
        * { box-sizing: border-box; }
        body { width: {{ $ancho === 58 ? 48 : 72 }}mm; max-width: 100%; margin: 0 auto; padding: 2mm 1mm 6mm; color: #000; background: #fff;
               font: {{ $ancho === 58 ? '11px/1.35' : '12.5px/1.4' }} Arial, Helvetica, sans-serif; overflow-wrap: anywhere; }
        h1 { font-size: {{ $ancho === 58 ? 14 : 17 }}px; line-height: 1.2; margin: 0 0 1mm; }
        h2 { font-size: {{ $ancho === 58 ? 12 : 14 }}px; margin: 0; }
        p { margin: 0; }
        .c { text-align: center; } .b { font-weight: bold; }
        .raya { border-top: 1px dashed #000; margin: 2mm 0; }
        .f { display: flex; justify-content: space-between; gap: 2mm; break-inside: avoid; }
        .f > :first-child { min-width: 0; } .f > :last-child { white-space: nowrap; text-align: right; }
        .texto > :last-child { white-space: normal; }
        .linea { break-inside: avoid; margin-bottom: 1.2mm; }
        .sangria { padding-left: 2mm; }
        .total { font-size: {{ $ancho === 58 ? 14 : 17 }}px; font-weight: bold; }
        .sello { border: 2px solid #000; padding: 1mm; margin: 2mm 0; text-align: center; font-weight: bold; break-inside: avoid; }
        .sello strong { display: block; font-size: {{ $ancho === 58 ? 18 : 22 }}px; letter-spacing: 1px; }
        .firma { margin-top: 14mm; border-top: 1px solid #000; text-align: center; }
        button { display: block; margin: 0 auto 4mm; min-height: 44px; padding: 0 24px; font: 600 16px Arial, sans-serif; color: #fff; background: #1f5ae0; border: 0; border-radius: 8px; }
        @media print { button { display: none; } }
    </style>
</head>
<body data-ticket @if ($auto) onload="window.print()" @endif>
    <button type="button" onclick="window.print()">Imprimir</button>
    <div class="c">
        <h1>{{ $empresa?->nombre }}</h1>
        @if ($empresa && $empresa->razon_social !== $empresa->nombre)<p>{{ $empresa->razon_social }}</p>@endif
        <p>RUC {{ $empresa?->ruc }}</p>
        @if (trim((string) ($direccion ?? '')) !== '' || $empresa?->direccion)<p>{{ ($direccion ?? '') ?: $empresa->direccion }}</p>@endif
        @if ($empresa?->telefono)<p>Tel. {{ $empresa->telefono }}</p>@endif
    </div>
    <div class="raya"></div>
    @yield('cuerpo')
</body>
</html>
