import React from 'react';
import { Aviso, Boton } from '@/Components/kit';
import { cn } from '@/lib/utils';

/** Botones fijos al pie de la ventana: siempre a la vista aunque el detalle sea largo. */
export const Pie = ({ children, className }) => (
  <div className={cn('sticky bottom-0 flex flex-wrap justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))]', className)}>{children}</div>
);

export const AbrirCaja = ({ children }) => <Aviso tono="alerta" acciones={<Boton href="/caja" tamano="sm">Abrir mi caja</Boton>}>{children}</Aviso>;
