// Marca: un ticket con código de barras sobre el guion turquesa de Data Business. `soloIcono` para el menú plegado.
import React from 'react';
import { cn } from '@/lib/utils';

export const IconoMarca = ({ className = 'h-9 w-9' }) => (
  <svg viewBox="0 0 32 32" className={cn('shrink-0', className)} aria-hidden="true">
    <rect width="32" height="32" rx="8" fill="#1652a8" />
    <path d="M9 6h14v17.500l-2.330-1.800-2.340 1.800L16 21.700l-2.330 1.800-2.340-1.800L9 23.500z" fill="#fff" />
    <path d="M12 10v7M14.500 10v7M16.500 10v7M20 10v7" stroke="#0a1428" strokeWidth="1.500" />
    <path d="M9 26.500h14" stroke="#00c8a8" strokeWidth="2.400" />
  </svg>
);

const Marca = ({ className, claro = false, soloIcono = false, icono }) => (
  <span className={cn('inline-flex items-center gap-2.5', className)}>
    <IconoMarca className={icono} />
    {!soloIcono && <span className={cn('font-titulo text-lg font-bold tracking-tight', claro ? 'text-white' : 'text-slate-950')}>POS.M</span>}
  </span>
);

/** Logo de Data Business, la empresa que hace el sistema. `claro` para fondos oscuros. */
export const DataBusiness = ({ claro = false, className = 'h-9' }) => (
  <img src={claro ? '/img/data-business-blanco.webp' : '/img/data-business.webp'} width="360" height="143" alt="Data Business" className={cn('w-auto', className)} />
);
export default Marca;
