import React from 'react';
import { Ban, Undo2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatoSoles } from '../utils/venta';
import { ANULADA, DEVUELTA, estadoVenta } from '../utils/ventas';

const ESTADOS = {
  [ANULADA]: { texto: 'Anulada', icono: Ban, clase: 'bg-red-50 text-red-800' },
  [DEVUELTA]: { texto: 'Con devolución', icono: Undo2, clase: 'bg-amber-50 text-amber-900' },
};

/** Etiqueta de estado. Lo normal no se etiqueta: solo resalta lo que cambió. */
export const EstadoVenta = ({ venta, className }) => {
  const e = ESTADOS[estadoVenta(venta)];
  return e ? (
    <span data-tag="allowRowEvents" className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[15px] font-medium leading-tight', e.clase, className)}>
      <e.icono className="pointer-events-none h-4 w-4 shrink-0" aria-hidden="true" /> {e.texto}
    </span>
  ) : null;
};

export const TotalVenta = ({ venta, className }) => {
  const anulada = estadoVenta(venta) === ANULADA;
  return (
    <span data-tag="allowRowEvents" className={cn('whitespace-nowrap tabular-nums', anulada ? 'text-slate-600 line-through' : 'text-slate-950', className)}>
      {formatoSoles(venta.TOTAL_VENTA)}
    </span>
  );
};
