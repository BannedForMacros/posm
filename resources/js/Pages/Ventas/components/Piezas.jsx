import React from 'react';
import { Link } from '@inertiajs/react';
import { cn } from '@/lib/utils';

/** Botones fijos al pie del diálogo: siempre a la vista aunque el detalle sea largo. */
export const Pie = ({ children, className }) => (
  <div className={cn('sticky bottom-0 flex flex-wrap justify-end gap-2 border-t border-slate-200 bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5', className)}>{children}</div>
);

export const AbrirCaja = ({ children }) => (
  <p className="flex flex-wrap items-center justify-between gap-x-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-[15px] text-amber-900">
    <span className="min-w-0 py-1.5">{children}</span>
    <Link href="/caja" className="inline-flex min-h-[44px] items-center font-semibold underline">Abrir mi caja</Link>
  </p>
);

/** Botón de una acción que no se deshace. */
export const claseAnular = 'border-red-700 bg-red-700 text-white hover:bg-red-800 focus-visible:ring-red-700';
