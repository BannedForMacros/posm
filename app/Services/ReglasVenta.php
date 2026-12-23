<?php

namespace App\Services;

use App\Models\Caja;
use App\Models\Promocion;
use App\Models\User;
use App\Models\VentaGuardada;
use App\Support\DescuentosVenta;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Qué puede cobrar una cajera sin pedir permiso: precios de catálogo, descuentos hasta el tope de
 * la caja y crédito hasta el límite del cliente. Lo que pase de ahí se junta en `motivos`, para
 * pedir una sola autorización por venta.
 */
final class ReglasVenta
{
    /**
     * @param  array<int, array{cod_articulo:int, cantidad:float, precio_unitario:float, precio_editado:bool, descuento:float}>  $detalles
     * @param  array<int, object>  $articulos  por codarticulo, con nombrearticulo y codfamilia
     * @param  string  $documento  DNI o RUC de quien compra: una cotización con cliente solo vale para él
     * @return array{calculo: array, precios_lista: array<int, ?float>, motivos: array<int, array{tipo:string, detalle:string}>}
     */
    public static function evaluar(User $user, Caja $caja, array $detalles, float $global, array $articulos, ?VentaGuardada $guardada = null, string $documento = ''): array
    {
        $calculo = DescuentosVenta::calcular(array_map(fn ($d) => [
            'cod_articulo' => $d['cod_articulo'],
            'codfamilia' => $articulos[$d['cod_articulo']]->codfamilia ?? null,
            'cantidad' => $d['cantidad'],
            'precio' => $d['precio_unitario'],
            'descuento' => $d['descuento'],
        ], $detalles), $global, Promocion::vigentesDe($user->ruc)->all());
        if ($calculo['global_excedido']) {
            throw ValidationException::withMessages(['descuento_global' => 'El descuento no puede ser mayor que el total.']);
        }

        foreach ($calculo['lineas'] as $i => $l) {
            if ($l['bruto'] <= 0 && $detalles[$i]['precio_unitario'] > 0) {
                throw ValidationException::withMessages(["detalles.{$i}.cantidad" => 'La cantidad es demasiado pequeña para cobrarla.']);
            }
        }

        $cliente = (string) ($guardada->contenido['cliente']['cliente_documento'] ?? '');
        $cotizacion = $guardada?->obliga() && ($cliente === '' || $cliente === $documento) ? $guardada : null;
        [$preciosLista, $motivos] = self::revisarPrecios($user, $caja, $detalles, $articulos, $cotizacion);
        if (! $cotizacion || ! self::esLoCotizado($cotizacion, $detalles, $global)) {
            array_push($motivos, ...self::revisarDescuentos($caja, $calculo, $detalles, $articulos));
        }

        return ['calculo' => $calculo, 'precios_lista' => $preciosLista, 'motivos' => $motivos];
    }

    /** Motivo por el que este crédito necesita permiso, o null si cabe en el límite del cliente. */
    public static function motivoCredito(string $ruc, ?object $cliente, string $nombre, float $monto): ?string
    {
        if (! $cliente || $cliente->limite_credito === null) {
            return "Crédito de S/ ".self::soles($monto)." a {$nombre}, que no tiene crédito aprobado";
        }
        $debe = (float) DB::table('cuentas_cobrar')->where('ruc', $ruc)->where('cliente_id', $cliente->id)->where('estado', 'pendiente')->sum('saldo');

        return round($debe + $monto, 2) > (float) $cliente->limite_credito
            ? "Crédito de S/ ".self::soles($monto)." a {$nombre}: ya debe S/ ".self::soles($debe).' y su límite es S/ '.self::soles($cliente->limite_credito)
            : null;
    }

    private static function revisarPrecios(User $user, Caja $caja, array $detalles, array $articulos, ?VentaGuardada $cotizacion): array
    {
        // Lo cotizado vale por la cantidad cotizada, no como precio nuevo para todo lo que se quiera llevar.
        $pedido = collect($detalles)->groupBy('cod_articulo')->map->sum('cantidad');
        $cotizados = collect($cotizacion?->contenido['lineas'] ?? [])
            ->filter(fn ($l) => ($pedido[(int) $l['cod_articulo']] ?? 0) <= (float) $l['cantidad'] + 0.00001)
            ->mapWithKeys(fn ($l) => [(int) $l['cod_articulo'] => (float) $l['precio_unitario']])->all();
        $catalogo = CatalogoVenta::precios($user->ruc, $caja->listaPrecios()?->id, array_column($detalles, 'cod_articulo'));
        $lista = [];
        $motivos = [];
        $errores = [];
        foreach ($detalles as $i => $d) {
            $cod = $d['cod_articulo'];
            $precio = $d['precio_unitario'];
            $normal = $catalogo[$cod] ?? null;
            $lista[$i] = $normal !== null && abs($normal - $precio) >= 0.005 ? $normal : null;
            if ($lista[$i] === null || (isset($cotizados[$cod]) && abs($cotizados[$cod] - $precio) < 0.005)) {
                continue;
            }
            $nombre = $articulos[$cod]->nombrearticulo ?? "Artículo {$cod}";
            if (! $d['precio_editado']) {
                $errores["detalles.{$i}.precio_unitario"] = "{$nombre} ahora cuesta S/ ".self::soles($normal).'.';
            } elseif (! $caja->permite_cambiar_precio) {
                $motivos[] = ['tipo' => 'precio', 'detalle' => self::cantidad($d['cantidad'])." × {$nombre} a S/ ".self::soles($precio).' (su precio es S/ '.self::soles($normal).')'];
            }
        }
        if ($errores) {
            throw ValidationException::withMessages($errores);
        }

        return [$lista, $motivos];
    }

    private static function revisarDescuentos(Caja $caja, array $calculo, array $detalles, array $articulos): array
    {
        $tope = (float) $caja->descuento_maximo;
        $motivos = [];
        // El reparto del descuento global puede cargar un céntimo de más a una línea; la venta entera no.
        $manual = array_sum(array_column($calculo['lineas'], 'descuento_manual'));
        $baseTotal = array_sum(array_map(fn ($l) => $l['bruto'] - $l['descuento_promocion'], $calculo['lineas']));
        $ventaDentroDelTope = $tope > 0 && $manual <= round($baseTotal * $tope / 100, 2) + 0.001;
        foreach ($calculo['lineas'] as $i => $l) {
            $base = $l['bruto'] - $l['descuento_promocion'];
            $permitido = $tope > 0 ? round($base * $tope / 100, 2) : 0;
            $propio = $detalles[$i]['descuento'];
            if ($l['descuento_manual'] <= 0 || $l['descuento_manual'] <= $permitido + 0.001
                || ($ventaDentroDelTope && $propio <= 0 && $l['descuento_manual'] <= $permitido + 0.011)) {
                continue;
            }
            $nombre = $articulos[$detalles[$i]['cod_articulo']]->nombrearticulo ?? 'Artículo';
            $porcentaje = $base > 0 ? round($l['descuento_manual'] / $base * 100, 1) : 100;
            $motivos[] = ['tipo' => 'descuento', 'detalle' => "Descuento de {$porcentaje} % en {$nombre}".($tope > 0 ? ' (tope '.(float) $tope.' %)' : '')];
        }

        // Un descuento a toda la venta es un solo permiso, no uno por artículo.
        if (count($motivos) > 3) {
            $motivos = [['tipo' => 'descuento', 'detalle' => 'Descuento de S/ '.self::soles($manual).' en la venta'.($tope > 0 ? ' (tope '.(float) $tope.' %)' : '')]];
        }

        return $motivos;
    }

    /** ¿Es exactamente lo que dice la cotización? Entonces su descuento ya fue autorizado al hacerla. */
    private static function esLoCotizado(VentaGuardada $guardada, array $detalles, float $global): bool
    {
        $normal = fn (array $lineas) => collect($lineas)->map(fn ($l) => [
            (int) $l['cod_articulo'], round((float) $l['cantidad'], 4), round((float) $l['precio_unitario'], 2), round((float) ($l['descuento'] ?? 0), 2),
        ])->sort()->values()->all();

        return $normal($guardada->contenido['lineas']) === $normal($detalles)
            && abs((float) ($guardada->contenido['descuento_global'] ?? 0) - $global) < 0.005;
    }

    public static function cantidad(float $n): string
    {
        return rtrim(rtrim(number_format($n, 4, '.', ''), '0'), '.');
    }

    private static function soles(float|string $n): string
    {
        return number_format((float) $n, 2);
    }
}
