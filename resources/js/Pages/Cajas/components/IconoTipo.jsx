import React from 'react';
import { cn } from '@/lib/utils';
import { tipoDe } from '../utils/autorizaciones';

const TONOS = { marca: 'bg-marca-50 text-marca-700', mal: 'bg-red-50 text-red-700', alerta: 'bg-amber-50 text-amber-800', neutro: 'bg-slate-100 text-slate-600' };

const IconoTipo = ({ tipo, className }) => {
  const { icono: Icono, tono } = tipoDe(tipo);
  return <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-lg', TONOS[tono], className)}><Icono className="h-[18px] w-[18px]" aria-hidden="true" /></span>;
};

export default IconoTipo;
