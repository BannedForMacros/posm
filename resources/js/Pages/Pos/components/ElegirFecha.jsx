// Fecha límite: plazos de un toque o el calendario del navegador.
import React from 'react';
import { cn } from '@/lib/utils';
import { sumarDias } from '../utils/pos';
import { foco } from './Dialogo';

/** @param hoy fecha del servidor, 'AAAA-MM-DD' */
const ElegirFecha = ({ etiqueta, hoy, dias, valor, deshabilitado, onCambio }) => (
  <div className="space-y-2">
    <label className="flex items-center gap-3">
      <span className="flex-1 text-base font-semibold text-slate-900">{etiqueta}</span>
      <input
        type="date"
        min={hoy}
        required
        disabled={deshabilitado}
        value={valor}
        onChange={(e) => onCambio(e.target.value)}
        className="h-12 rounded-xl border border-slate-300 px-3 text-base tabular-nums text-slate-950 focus:border-marca-600 focus:outline-none focus:ring-2 focus:ring-marca-600/30"
      />
    </label>
    <div className="flex gap-2" role="group" aria-label={etiqueta}>
      {dias.map((n) => {
        const fecha = sumarDias(hoy, n);
        return (
          <button key={n} type="button" disabled={deshabilitado} aria-pressed={valor === fecha} onClick={() => onCambio(fecha)}
            className={cn('h-11 flex-1 whitespace-nowrap rounded-xl border px-1 text-[15px] font-semibold tabular-nums transition-colors duration-150',
              valor === fecha ? 'border-marca-600 bg-marca-50 text-marca-700' : 'border-slate-300 bg-white text-slate-900 hover:bg-slate-100', foco)}>
            {n} días
          </button>
        );
      })}
    </div>
  </div>
);

export default ElegirFecha;
