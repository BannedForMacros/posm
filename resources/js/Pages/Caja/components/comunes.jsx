// Piezas de caja y dinero. Botones, campos, avisos y tarjetas vienen del kit (@/Components/kit).
import React from 'react';
import { cn } from '@/lib/utils';
import { claseInput } from '@/Components/kit/base';
import { formatoSoles, limpiarPrecio } from '@/Pages/Ventas/utils/venta';

export { claseBoton, claseInput, Boton, BotonIcono, TextoError, AvisoError, Entrada } from '@/Components/kit/base';

/** Ya no hace falta: Campo y PieFormulario usan los tamaños del kit. */
export const FORMULARIO = '';

export const InputMonto = React.forwardRef(({ valor, onCambio, error, grande = false, className, ...props }, ref) => (
  <span className="relative mt-1.5 block">
    <span className={cn('pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-500', grande ? 'text-xl' : 'text-base')} aria-hidden="true">S/</span>
    <input
      ref={ref}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      aria-invalid={Boolean(error)}
      className={claseInput(error, cn('mt-0 pl-12 pr-4 text-right tabular-nums', grande && 'h-[68px] pl-14 font-precio text-4xl font-bold', className))}
      value={valor}
      onChange={(e) => onCambio(limpiarPrecio(e.target.value))}
      {...props}
    />
  </span>
));
InputMonto.displayName = 'InputMonto';

export const Diferencia = ({ valor }) => {
  if (valor === null || valor === undefined) return <span className="text-slate-500">—</span>;
  const n = Number(valor);
  const color = n === 0 ? 'text-emerald-700' : n < 0 ? 'text-red-700' : 'text-amber-800';
  return (
    <span className={cn('font-semibold tabular-nums', color)}>
      {n === 0 ? 'Cuadrado' : `${n < 0 ? 'Falta' : 'Sobra'} ${formatoSoles(Math.abs(n))}`}
    </span>
  );
};
