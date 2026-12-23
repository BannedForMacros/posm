import React, { memo, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { Minus, Plus, Trash2 } from 'lucide-react';
import { formatoCantidad, formatoSoles } from '@/Pages/Ventas/utils/venta';
import { siglaUnidad } from '../utils/pos';
import { PORCENTAJE } from '../utils/precios';
import { sinRobarFoco } from './TecladoNumerico';

const paso =
  'flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-900 transition-[background-color,transform] duration-100 hover:bg-slate-100 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-marca-600';

/**
 * @param importe lo que da calcularVenta para esta línea
 * @param toque   cambia cada vez que se toca esta línea: la trae a la vista y la resalta
 */
const LineaCarrito = ({ linea, importe, error, toque, onSumar, onRestar, onEditar }) => {
  const { articulo: a, cantidad, precio_unitario: precio, descuento } = linea;
  const ref = useRef(null);
  const sigla = siglaUnidad(a);
  const rebaja = importe.descuentoPromocion + importe.descuentoLinea;
  const motivo = importe.promocion ?? linea.promocion ?? (descuento?.tipo === PORCENTAJE ? `Descuento ${descuento.valor} %` : 'Descuento');

  useEffect(() => {
    if (toque) ref.current?.scrollIntoView({ block: 'nearest' });
  }, [toque]);

  return (
    <li ref={ref} className="relative border-b border-slate-200 px-3 py-2.5">
      {toque > 0 && (
        <motion.span key={toque} aria-hidden className="pointer-events-none absolute inset-0 bg-marca-100"
          initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 0.6, ease: 'easeOut' }} />
      )}
      <div className="relative flex items-center gap-2">
        <button
          type="button"
          onClick={() => onEditar(linea)}
          aria-label={`Cambiar cantidad, precio o descuento de ${a.nombre}`}
          className="min-h-11 min-w-0 flex-1 rounded-lg text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-marca-600"
        >
          <span className="line-clamp-2 break-words text-[15px] font-semibold leading-snug text-slate-950">{a.nombre}</span>
          <span className="block text-[15px] tabular-nums text-slate-600">
            {formatoSoles(precio)}{sigla && ` / ${sigla}`}
            {linea.precioEditado && a.precio > 0 && <s className="ml-1.5 text-slate-500">{formatoSoles(a.precio)}</s>}
          </span>
        </button>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <span className="whitespace-nowrap text-base font-bold tabular-nums text-slate-950">
            {rebaja > 0 && <s className="mr-1.5 text-[15px] font-medium text-slate-500">{formatoSoles(importe.bruto)}</s>}
            {formatoSoles(importe.subtotal)}
          </span>
          <div className="flex items-center">
            <button type="button" onMouseDown={sinRobarFoco} onClick={() => onRestar(linea)} className={paso}
              aria-label={cantidad <= 1 ? `Quitar ${a.nombre}` : `Restar uno a ${a.nombre}`}>
              {cantidad <= 1 ? <Trash2 className="h-5 w-5" /> : <Minus className="h-5 w-5" />}
            </button>
            <button type="button" onClick={() => onEditar(linea)} aria-label={`Cantidad: ${formatoCantidad(cantidad)}. Cambiar`}
              className="h-11 min-w-12 rounded-lg px-1 text-center text-base font-bold tabular-nums text-slate-950 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-marca-600">
              {formatoCantidad(cantidad)}{sigla && <span className="text-sm font-medium"> {sigla}</span>}
            </button>
            <button type="button" onMouseDown={sinRobarFoco} onClick={() => onSumar(linea)} className={paso} aria-label={`Sumar uno a ${a.nombre}`}>
              <Plus className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>
      {rebaja > 0 && (
        <p className="relative mt-0.5 flex justify-between gap-3 text-[15px] font-medium tabular-nums text-green-700">
          <span className="min-w-0 truncate">{motivo}</span><span className="whitespace-nowrap">−{formatoSoles(rebaja)}</span>
        </p>
      )}
      {error && <p className="relative mt-1 text-[15px] font-medium text-red-700" role="alert">{error}</p>}
    </li>
  );
};

export default memo(LineaCarrito);
