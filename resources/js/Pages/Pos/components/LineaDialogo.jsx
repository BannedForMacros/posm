// Cantidad y/o precio con teclado en pantalla. Sirve para agregar productos por medida o sin
// precio y para corregir una línea del carrito.
import React, { useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { formatoCantidad, formatoSoles, limpiarCantidad, limpiarPrecio, redondear2 } from '@/Pages/Ventas/utils/venta';
import { aplicarTecla, siglaUnidad } from '../utils/pos';
import Dialogo, { Boton } from './Dialogo';
import TecladoNumerico from './TecladoNumerico';

const LIMPIAR = { cantidad: limpiarCantidad, precio: limpiarPrecio };

/**
 * @param campos    ['cantidad'] | ['precio'] | ['cantidad', 'precio']
 * @param onGuardar (cantidad, precio) => mensaje de error o null
 */
const LineaDialogo = ({ articulo, campos, cantidad, precio, textoGuardar, onGuardar, onQuitar, onCerrar }) => {
  const [valores, setValores] = useState({ cantidad: String(cantidad ?? ''), precio: precio ? Number(precio).toFixed(2) : '' });
  const [activo, setActivo] = useState(campos[0]);
  const [reemplazar, setReemplazar] = useState(true);
  const [error, setError] = useState('');
  const refs = useRef({});
  const sigla = siglaUnidad(articulo);
  const importe = redondear2(Number(valores.cantidad) * Number(valores.precio));

  const activar = (campo) => {
    refs.current[campo]?.focus();
    refs.current[campo]?.select();
  };
  const cambiar = (campo, valor) => {
    setValores((v) => ({ ...v, [campo]: LIMPIAR[campo](valor) }));
    setReemplazar(false);
    setError('');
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
    const fallo = onGuardar(Number(valores.cantidad), Number(valores.precio));
    if (fallo) setError(fallo);
  };

  return (
    <Dialogo titulo={articulo.nombre} onCerrar={onCerrar} ancho="sm:max-w-sm">
      <form onSubmit={guardar} noValidate className="space-y-4 p-4">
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
                onFocus={(e) => { setActivo(campo); setReemplazar(true); e.target.select(); }}
                className={cn(
                  'mt-1 h-16 w-full rounded-xl border-2 px-3 text-right text-3xl font-bold tabular-nums text-slate-950 focus:outline-none focus:ring-0',
                  activo === campo ? 'border-marca-600 focus:border-marca-600' : 'border-slate-300'
                )}
              />
            </label>
          ))}
        </div>

        <p className="flex min-h-6 items-baseline justify-between gap-3 text-[15px] text-slate-600">
          <span className="tabular-nums">
            {!campos.includes('precio') && `${formatoSoles(precio)}${sigla ? ` por ${sigla}` : ''}`}
            {campos.includes('precio') && articulo.stock !== null && `${formatoCantidad(articulo.stock)}${sigla ? ` ${sigla}` : ''} en stock`}
          </span>
          <span className="text-lg font-bold tabular-nums text-slate-950">{importe > 0 && formatoSoles(importe)}</span>
        </p>
        {error && <p role="alert" className="text-[15px] font-medium text-red-700">{error}</p>}

        <TecladoNumerico onTecla={(t) => cambiar(activo, aplicarTecla(valores[activo], t, reemplazar))} />

        <div className="flex gap-2">
          {onQuitar && <Boton variante="secundario" onClick={onQuitar} className="text-red-700">Quitar</Boton>}
          <Boton type="submit" className="flex-1">{textoGuardar}</Boton>
        </div>
      </form>
    </Dialogo>
  );
};

export default LineaDialogo;
