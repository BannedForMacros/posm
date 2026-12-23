// Marca: un ticket con código de barras. `soloIcono` para el menú plegado.
import React from 'react';
import { cn } from '@/lib/utils';

export const IconoMarca = ({ className = 'h-9 w-9' }) => (
  <svg viewBox="0 0 32 32" className={cn('shrink-0', className)} aria-hidden="true">
    <rect width="32" height="32" rx="8" fill="#1f5ae0" />
    <path d="M9 7h14v18l-2.33-1.8L18.33 25 16 23.2 13.67 25l-2.34-1.8L9 25z" fill="#fff" />
    <path d="M12 11v7M14.5 11v7M16.5 11v7M20 11v7" stroke="#0a1022" strokeWidth="1.5" />
  </svg>
);

const Marca = ({ className, claro = false, soloIcono = false, icono }) => (
  <span className={cn('inline-flex items-center gap-2.5', className)}>
    <IconoMarca className={icono} />
    {!soloIcono && <span className={cn('text-lg font-bold tracking-tight', claro ? 'text-white' : 'text-slate-950')}>POS.M</span>}
  </span>
);
export default Marca;
