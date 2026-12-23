// La promoción como etiqueta de góndola: lo primero que lee el cliente en el estante.
import React from 'react';
import { cn } from '@/lib/utils';
import { etiqueta } from '../utils/promocion';

const Etiqueta = ({ promocion, grande = false, apagada = false }) => {
  const t = etiqueta(promocion);
  return (
    <span className={cn('flex shrink-0 flex-col items-center justify-center rounded-lg border bg-white px-2 text-center font-precio font-extrabold tracking-tight',
      grande ? 'min-h-[104px] w-full border-slate-300' : 'h-14 w-[92px]', apagada ? 'border-slate-200 text-slate-500' : grande ? 'text-marca-700' : 'border-marca-200 bg-marca-50 text-marca-800')}>
      <span className={cn('whitespace-nowrap leading-none', grande ? 'text-5xl' : 'text-[26px]', !t && 'text-slate-500')}>{t?.grande ?? '?'}</span>
      {t?.chica && <span className={cn('mt-1 font-semibold leading-none', grande ? 'text-lg' : 'text-sm')}>{t.chica}</span>}
    </span>
  );
};

export default Etiqueta;
