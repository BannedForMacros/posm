// Periodo, caja y cajero. Se aplican al instante a todas las secciones.
import React from 'react';
import { Pestanas, claseInput, claseTarjeta } from '@/Components/kit';
import { cn } from '@/lib/utils';
import { hoy, periodos } from '../utils/reportes';

const Campo = ({ etiqueta, children }) => (
  <label className="block min-w-0 text-sm font-medium text-slate-800">{etiqueta}{children}</label>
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
  const rangos = periodos();

  return (
    <section aria-label="Filtros" className={cn(claseTarjeta, 'flex flex-wrap items-end gap-x-6 gap-y-4 p-4 sm:px-5')}>
      <Pestanas etiqueta="Periodo" className="w-full xl:w-auto" valor={rangos.find((p) => p.desde === filtros.desde && p.hasta === filtros.hasta)?.clave}
        opciones={rangos.map((p) => ({ valor: p.clave, nombre: p.nombre }))}
        onCambio={(clave) => { const p = rangos.find((r) => r.clave === clave); onCambio({ ...filtros, desde: p.desde, hasta: p.hasta }); }} />
      <div className="grid min-w-0 flex-1 basis-full grid-cols-2 gap-3 md:grid-cols-4 xl:basis-0">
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
    </section>
  );
};

export default Filtros;
