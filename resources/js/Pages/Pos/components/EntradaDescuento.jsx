// Descuento en % o en soles, con los más usados a un toque. Lo usan la línea y la venta completa.
import React from 'react';
import { LockKeyhole } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatoSoles } from '@/Pages/Ventas/utils/venta';
import { PORCENTAJE, SOLES, descuentoValido } from '../utils/precios';
import { foco } from './Dialogo';
import { sinRobarFoco } from './TecladoNumerico';

const RAPIDOS = { [PORCENTAJE]: ['5', '10', '15', '20'], [SOLES]: ['1', '2', '5', '10'] };

export const descuentoDe = ({ tipo, valor }) => descuentoValido({ tipo, valor });

/** Por qué no se puede usar ese descuento, o null. */
export const errorDescuento = (entrada, monto) => {
  const d = descuentoDe(entrada);
  if (d?.tipo === PORCENTAJE && d.valor > 100) return 'El descuento no puede pasar de 100 %.';
  if (d?.tipo === SOLES && d.valor > monto) return `El descuento no puede pasar de ${formatoSoles(monto)}.`;
  return null;
};

export const PedirPin = ({ children }) => (
  <p className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-[15px] font-medium text-amber-900" role="status">
    <LockKeyhole className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" /> <span>{children}</span>
  </p>
);

/** @param entrada { tipo: '%' | 'S/', valor: texto } */
const EntradaDescuento = ({ entrada, activo, campoRef, autoFocus, onCambio, onFocus }) => (
  <div>
    <span className="text-[15px] font-medium text-slate-700" id="etiqueta-descuento">Descuento</span>
    <div className={cn('mt-1 flex h-14 overflow-hidden rounded-xl border-2', activo ? 'border-marca-600' : 'border-slate-300')}>
      <div className="flex shrink-0 gap-1 border-r border-slate-200 bg-slate-100 p-1" role="group" aria-label="Unidad del descuento">
        {[PORCENTAJE, SOLES].map((t) => (
          <button key={t} type="button" aria-pressed={entrada.tipo === t} aria-label={t === PORCENTAJE ? 'En porcentaje' : 'En soles'}
            onMouseDown={sinRobarFoco}
            onClick={() => { onCambio({ tipo: t, valor: '' }); campoRef.current?.focus(); }}
            className={cn('w-12 rounded-lg text-lg font-bold transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-marca-600',
              entrada.tipo === t ? 'bg-white text-slate-950 shadow-[0_1px_3px_rgb(15_24_48/0.18)]' : 'text-slate-700 hover:text-slate-950')}>
            {t}
          </button>
        ))}
      </div>
      <input
        ref={campoRef}
        autoFocus={autoFocus}
        inputMode="none"
        autoComplete="off"
        aria-labelledby="etiqueta-descuento"
        value={entrada.valor}
        placeholder="0"
        onChange={(e) => onCambio({ ...entrada, valor: e.target.value })}
        onFocus={onFocus}
        className="w-full min-w-0 border-0 px-3 text-right text-2xl font-bold tabular-nums text-slate-950 placeholder:text-slate-400 focus:outline-none focus:ring-0"
      />
    </div>
    <div className="mt-2 grid grid-cols-4 gap-2" role="group" aria-label="Descuentos frecuentes">
      {RAPIDOS[entrada.tipo].map((v) => (
        <button key={v} type="button" onMouseDown={sinRobarFoco} aria-pressed={entrada.valor === v}
          onClick={() => { onCambio({ ...entrada, valor: entrada.valor === v ? '' : v }); campoRef.current?.focus(); }}
          className={cn('h-11 whitespace-nowrap rounded-xl border text-[15px] font-semibold tabular-nums transition-colors duration-150',
            entrada.valor === v ? 'border-marca-600 bg-marca-50 text-marca-700' : 'border-slate-300 bg-white text-slate-900 hover:bg-slate-100', foco)}>
          {entrada.tipo === PORCENTAJE ? `${v} %` : `S/ ${v}`}
        </button>
      ))}
    </div>
  </div>
);

export default EntradaDescuento;
