// Piezas visuales compartidas por las pantallas de caja.
import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatoSoles, limpiarPrecio } from '@/Pages/Ventas/utils/venta';

const foco = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-marca-500 focus-visible:ring-offset-2';

const VARIANTES = {
  primario: 'bg-marca-600 text-white shadow-sm hover:bg-marca-700',
  oscuro: 'bg-slate-950 text-white hover:bg-slate-800',
  borde: 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50',
  suave: 'text-slate-600 hover:bg-slate-100 hover:text-slate-950',
};

export const claseBoton = (variante = 'borde', extra = '') => cn(
  'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-4 text-[15px] font-semibold',
  'transition-[background-color,color,transform] duration-150 ease-out motion-safe:active:scale-[0.98]',
  'disabled:cursor-not-allowed disabled:opacity-60',
  foco, VARIANTES[variante], extra,
);

export const Boton = ({ variante = 'borde', icono: Icono, className, children, ...props }) => (
  <button type="button" className={claseBoton(variante, className)} {...props}>
    {Icono && <Icono className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />}
    {children}
  </button>
);

/** Botón solo con ícono, de 44 px. */
export const BotonIcono = ({ icono: Icono, etiqueta, ...props }) => (
  <button type="button" title={etiqueta} aria-label={etiqueta}
    className={cn('inline-flex h-11 w-11 items-center justify-center rounded-lg text-slate-500 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-950', foco)}
    {...props}>
    <Icono className="h-[18px] w-[18px]" aria-hidden="true" />
  </button>
);

export const claseInput = (error, extra = '') => cn(
  'mt-1 block h-11 w-full rounded-lg border bg-white px-3 text-base text-slate-950 placeholder:text-slate-500',
  'transition-[border-color,box-shadow] duration-150 ease-out focus:outline-none focus:ring-2',
  'disabled:bg-slate-100 disabled:text-slate-500',
  error ? 'border-red-500 focus:border-red-500 focus:ring-red-500/30' : 'border-slate-300 focus:border-marca-500 focus:ring-marca-500/40',
  extra,
);

/** Adapta Campo y PieFormulario a los tamaños de caja (texto de 15 px, botones de 44 px). */
export const FORMULARIO = '[&_label>span]:text-[15px] [&_label>p]:text-[15px] [&_label>p]:leading-snug [&_.pie_button]:min-h-[44px] [&_.pie_button]:text-[15px]';

export const InputMonto = React.forwardRef(({ valor, onCambio, error, grande = false, className, ...props }, ref) => (
  <span className="relative mt-1 block">
    <span className={cn('pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-500', grande ? 'text-xl' : 'text-base')} aria-hidden="true">S/</span>
    <input
      ref={ref}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      aria-invalid={Boolean(error)}
      className={claseInput(error, cn('mt-0 pl-12 pr-4 text-right tabular-nums', grande && 'h-16 pl-14 text-3xl font-semibold', className))}
      value={valor}
      onChange={(e) => onCambio(limpiarPrecio(e.target.value))}
      {...props}
    />
  </span>
));
InputMonto.displayName = 'InputMonto';

export const TextoError = ({ id, children }) => (children
  ? <p id={id} role="alert" className="mt-1.5 text-[15px] text-red-700">{children}</p>
  : null);

export const AvisoError = ({ children, onReintentar, className }) => (children ? (
  <div role="alert" className={cn('flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-[15px] text-red-800', className)}>
    <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
    <span className="min-w-0 flex-1">{children}</span>
    {onReintentar && <button type="button" onClick={onReintentar} className={cn('min-h-[44px] rounded px-2 font-semibold underline', foco)}>Reintentar</button>}
  </div>
) : null);

export const Diferencia = ({ valor }) => {
  if (valor === null || valor === undefined) return <span className="text-slate-500">—</span>;
  const n = Number(valor);
  const color = n === 0 ? 'text-green-700' : n < 0 ? 'text-red-700' : 'text-amber-700';
  return (
    <span className={cn('font-semibold tabular-nums', color)}>
      {n === 0 ? 'Cuadrado' : `${n < 0 ? 'Falta' : 'Sobra'} ${formatoSoles(Math.abs(n))}`}
    </span>
  );
};

/** Aparición corta de una sección; sin movimiento si el sistema lo pide. */
export const Entrada = ({ retraso = 0, className, children }) => {
  const quieto = useReducedMotion();
  return (
    <motion.div className={className} initial={quieto ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: 'easeOut', delay: retraso }}>
      {children}
    </motion.div>
  );
};
