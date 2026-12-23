// Bloque blanco con título, y botón para bajar la sección a Excel.
import React from 'react';
import { Download } from 'lucide-react';
import { cn } from '@/lib/utils';
import { claseBoton } from '@/Pages/Caja/components/comunes';

export const Exportar = ({ href, texto = 'Exportar' }) => (
  <a href={href} className={claseBoton('borde', 'shrink-0')} title="Descarga un archivo que abre en Excel">
    <Download className="h-[18px] w-[18px]" aria-hidden="true" /> {texto}
  </a>
);

const Panel = ({ titulo, detalle, accion, className, children }) => (
  <section className={cn('min-w-0 rounded-xl bg-white p-4 shadow-sm sm:p-6', className)}>
    {(titulo || accion) && (
      <div className="mb-3 flex flex-col items-start gap-3 sm:flex-row sm:justify-between sm:gap-4">
        <div className="min-w-0">
          <h2 className="text-xl font-bold text-slate-950">{titulo}</h2>
          {detalle && <p className="mt-0.5 max-w-[75ch] text-[15px] text-slate-600">{detalle}</p>}
        </div>
        {accion}
      </div>
    )}
    {children}
  </section>
);

export const Esqueleto = ({ alto = 'h-64' }) => <div className={cn('rounded-xl bg-white shadow-sm motion-safe:animate-pulse', alto)}><div className="m-6 h-6 w-48 translate-y-6 rounded bg-slate-100" /></div>;

export default Panel;
