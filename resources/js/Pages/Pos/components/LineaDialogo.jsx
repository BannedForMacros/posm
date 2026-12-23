// Cantidad, precio y descuento con teclado en pantalla. Sirve para agregar productos por medida o
// sin precio y para corregir una línea del carrito.
import React, { useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { formatoCantidad, formatoSoles, limpiarCantidad, limpiarPrecio } from '@/Pages/Ventas/utils/venta';
import { aplicarTecla, cambiarLinea, siglaUnidad, tienePrecio } from '../utils/pos';
import { PORCENTAJE, calcularCarrito, mismoDescuento, pasaDelTope } from '../utils/precios';
import Dialogo, { Boton } from './Dialogo';
import EntradaDescuento, { PedirPin, descuentoDe, errorDescuento } from './EntradaDescuento';
import TecladoNumerico from './TecladoNumerico';

const LIMPIAR = { cantidad: limpiarCantidad, precio: limpiarPrecio };

/**
 * @param campos      ['cantidad'] | ['precio'] | ['cantidad', 'precio']
 * @param linea       la línea del carrito que se corrige; null al agregar
 * @param tope        % que se puede descontar sin PIN, o null si quien vende administra
 * @param precioLibre se puede cambiar el precio sin PIN
 * @param onGuardar   ({ cantidad, precio, descuento }) => mensaje de error o null
 */
const LineaDialogo = ({ articulo, campos, cantidad, precio, linea = null, promociones, tope, precioLibre, onGuardar, onQuitar, onCerrar }) => {
  const [valores, setValores] = useState({ cantidad: String(cantidad ?? ''), precio: precio ? Number(precio).toFixed(2) : '' });
  const [entrada, setEntrada] = useState({ tipo: linea?.descuento?.tipo ?? PORCENTAJE, valor: linea?.descuento ? String(linea.descuento.valor) : '' });
  const [activo, setActivo] = useState(campos[0]);
  const [reemplazar, setReemplazar] = useState(true);
  const [error, setError] = useState('');
  const refs = useRef({});
  const refDescuento = useRef(null);
  const sigla = siglaUnidad(articulo);

  const descuento = descuentoDe(entrada);
  const cambios = { cantidad: Number(valores.cantidad) || 0, precio: Number(valores.precio) || 0, descuento };
  const nueva = cambiarLinea(linea ?? { articulo, precio_unitario: precio }, cambios);
  const calculo = calcularCarrito([nueva], null, promociones);
  const [importe] = calculo.lineas;
  const sinDescuento = descuento ? calcularCarrito([{ ...nueva, descuento: null }], null, promociones).lineas[0] : importe;
  const cambioPrecio = linea && !nueva.cotizado && tienePrecio(articulo.precio) && cambios.precio > 0 && nueva.precioEditado;
  // Lo que ya venía autorizado en una cotización no vuelve a pedir permiso.
  const yaCotizado = linea?.cotizado && mismoDescuento(descuento, linea.descuento) && cambios.cantidad === linea.cantidad;
  const pideDescuento = linea && tope !== null && descuento && !yaCotizado && pasaDelTope(calculo, tope);

  const activar = (campo) => {
    refs.current[campo]?.focus();
    refs.current[campo]?.select();
  };
  const alEnfocar = (campo) => (e) => { setActivo(campo); setReemplazar(true); e.target.select(); };
  const cambiar = (campo, valor) => {
    setValores((v) => ({ ...v, [campo]: LIMPIAR[campo](valor) }));
    setReemplazar(false);
    setError('');
  };
  const cambiarEntrada = (e) => {
    setEntrada({ ...e, valor: limpiarPrecio(e.valor) });
    setReemplazar(false);
    setError('');
  };
  const tecla = (t) => {
    if (activo === 'descuento') cambiarEntrada({ ...entrada, valor: aplicarTecla(entrada.valor, t, reemplazar) });
    else cambiar(activo, aplicarTecla(valores[activo], t, reemplazar));
  };

  const guardar = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const malo = campos.find((c) => !(Number(valores[c]) > 0));
    if (malo) {
      // Con un campo listo y el otro vacío, Enter pasa al que falta.
      if (malo !== activo) activar(malo);
      else setError(malo === 'cantidad' ? 'Indica la cantidad.' : 'Indica el precio.');
      return;
    }
    const fallo = errorDescuento(entrada, importe.bruto) ?? onGuardar(cambios);
    if (fallo) setError(fallo);
  };

  return (
    <Dialogo titulo={articulo.nombre} onCerrar={onCerrar} ancho={linea ? 'sm:max-w-2xl' : 'sm:max-w-sm'}>
      <form onSubmit={guardar} noValidate className={cn('grid gap-4 p-4', linea && 'sm:grid-cols-[1fr_16rem] sm:gap-6 sm:p-5')}>
        <div className="space-y-3.5">
          <div className={cn('grid gap-3', campos.length > 1 && 'grid-cols-2')}>
            {campos.map((campo, i) => (
              <label key={campo} className="block">
                <span className="text-[15px] font-medium text-slate-700">
                  {campo === 'cantidad' ? `Cantidad${sigla ? ` (${sigla})` : ''}` : `Precio (S/${sigla ? ` por ${sigla}` : ''})`}
                </span>
                <input
                  ref={(el) => { refs.current[campo] = el; }}
                  autoFocus={i === 0}
                  // Sin teclado del sistema: ya está el de la pantalla, y el físico sigue sirviendo.
                  inputMode="none"
                  autoComplete="off"
                  value={valores[campo]}
                  placeholder={campo === 'cantidad' ? '0' : '0.00'}
                  onChange={(e) => cambiar(campo, e.target.value)}
                  onFocus={alEnfocar(campo)}
                  className={cn(
                    'mt-1 h-16 w-full rounded-xl border-2 px-3 text-right text-3xl font-bold tabular-nums text-slate-950 focus:outline-none focus:ring-0',
                    activo === campo ? 'border-marca-600 focus:border-marca-600' : 'border-slate-300'
                  )}
                />
              </label>
            ))}
          </div>

          {linea && (
            <EntradaDescuento entrada={entrada} activo={activo === 'descuento'} campoRef={refDescuento} onCambio={cambiarEntrada} onFocus={alEnfocar('descuento')} />
          )}

          <p className="flex min-h-6 items-baseline justify-between gap-3 text-[15px] text-slate-600">
            <span className="tabular-nums">
              {!campos.includes('precio') && `${formatoSoles(precio)}${sigla ? ` por ${sigla}` : ''}`}
              {campos.includes('precio') && articulo.stock !== null && `${formatoCantidad(articulo.stock)}${sigla ? ` ${sigla}` : ''} en stock`}
            </span>
            {importe.bruto > 0 && (
              <span className="whitespace-nowrap text-lg font-bold tabular-nums text-slate-950">
                {importe.subtotal < importe.bruto && <s className="mr-2 text-base font-medium text-slate-500">{formatoSoles(importe.bruto)}</s>}
                {formatoSoles(importe.subtotal)}
              </span>
            )}
          </p>
          {linea && sinDescuento.promocion && (
            <p className="text-[15px] font-medium text-green-700">
              {descuento
                ? <span className="text-slate-700">Con este descuento ya no se aplica {sinDescuento.promocion} (−{formatoSoles(sinDescuento.descuentoPromocion)}).</span>
                : <>{sinDescuento.promocion}: −{formatoSoles(sinDescuento.descuentoPromocion)}</>}
            </p>
          )}
          {error ? <p role="alert" className="text-[15px] font-medium text-red-700">{error}</p>
            : pideDescuento || (cambioPrecio && !precioLibre) ? (
              <PedirPin>
                {pideDescuento ? (tope > 0 ? `Pasa del ${tope} % permitido: ` : 'Por el descuento, ') : 'Por el cambio de precio, '}
                al cobrar se pedirá el PIN de un administrador.
              </PedirPin>
            ) : linea && tope > 0 && activo === 'descuento' && <p className="text-[15px] text-slate-600">Puedes descontar hasta {tope} % sin pedir permiso.</p>}
        </div>

        <TecladoNumerico className={cn('self-start', linea && 'max-sm:[&>button]:h-12')} onTecla={tecla} />

        <div className={cn('flex gap-2', linea && 'sm:col-span-2')}>
          {onQuitar && <Boton variante="secundario" onClick={onQuitar} className="text-red-700">Quitar</Boton>}
          <Boton type="submit" className="flex-1">{linea ? 'Guardar' : 'Agregar'}</Boton>
        </div>
      </form>
    </Dialogo>
  );
};

export default LineaDialogo;
