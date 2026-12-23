import React from 'react';
import { Ban, Undo2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Insignia } from '@/Components/kit';
import { formatoSoles } from '../utils/venta';
import { ANULADA, DEVUELTA, estadoVenta } from '../utils/ventas';

const ESTADOS = {
  [ANULADA]: { texto: 'Anulada', icono: Ban, tono: 'mal' },
  [DEVUELTA]: { texto: 'Con devolución', icono: Undo2, tono: 'alerta' },
};

/** Etiqueta de estado. Lo normal no se etiqueta: solo resalta lo que cambió. */
export const EstadoVenta = ({ venta, className }) => {
  const e = ESTADOS[estadoVenta(venta)];
  return e ? <Insignia tono={e.tono} icono={e.icono} className={cn('pointer-events-none', className)}>{e.texto}</Insignia> : null;
};

export const TotalVenta = ({ venta, className }) => {
  const anulada = estadoVenta(venta) === ANULADA;
  return (
    <span className={cn('whitespace-nowrap tabular-nums', anulada ? 'text-slate-600 line-through' : 'text-slate-950', className)}>
      {formatoSoles(venta.TOTAL_VENTA)}
    </span>
  );
};
