// Periodo, caja y cajero. Se aplican al instante a todas las secciones.
import React from 'react';
import { cn } from '@/lib/utils';
import { claseInput } from '@/Pages/Caja/components/comunes';
import { hoy, periodos } from '../utils/reportes';

const Campo = ({ etiqueta, children }) => (
  <label className="block min-w-0 text-[15px] font-medium text-slate-700">{etiqueta}{children}</label>
);

const Filtros = ({ filtros, opciones, onCambio }) => {
  const fecha = (campo) => (e) => {
    const v = e.target.value;
    if (!v) return; // a medio escribir
    const f = { ...filtros, [campo]: v };
    // Si las fechas se cruzan, la otra acompaña a la que se acaba de elegir.
    if (f.desde > f.hasta) f[campo === 'desde' ? 'hasta' : 'desde'] = v;
    onCambio(f);
  };

  return (
    <div className="space-y-4 rounded-xl bg-white p-4 shadow-sm sm:p-6">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Periodo">
        {periodos().map((p) => {
          const activo = p.desde === filtros.desde && p.hasta === filtros.hasta;
          return (
            <button key={p.clave} type="button" aria-pressed={activo} onClick={() => onCambio({ ...filtros, desde: p.desde, hasta: p.hasta })}
              className={cn('min-h-[44px] flex-1 whitespace-nowrap rounded-lg px-4 sm:flex-none text-[15px] font-semibold transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-marca-500 focus-visible:ring-offset-2',
                activo ? 'bg-slate-950 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200')}>
              {p.nombre}
            </button>
          );
        })}
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Campo etiqueta="Desde"><input type="date" value={filtros.desde} max={hoy()} onChange={fecha('desde')} className={claseInput(false)} /></Campo>
        <Campo etiqueta="Hasta"><input type="date" value={filtros.hasta} max={hoy()} onChange={fecha('hasta')} className={claseInput(false)} /></Campo>
        <Campo etiqueta="Caja">
          <select value={filtros.caja_id} onChange={(e) => onCambio({ ...filtros, caja_id: e.target.value })} className={claseInput(false, 'pr-9')}>
            <option value="">Todas</option>
            {opciones.cajas.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
        </Campo>
        <Campo etiqueta="Cajero">
          <select value={filtros.user_id} onChange={(e) => onCambio({ ...filtros, user_id: e.target.value })} className={claseInput(false, 'pr-9')}>
            <option value="">Todos</option>
            {opciones.cajeros.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
        </Campo>
      </div>
    </div>
  );
};

export default Filtros;
