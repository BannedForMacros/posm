import React from 'react';
import { cn } from '@/lib/utils';
import { TextoError, claseInput } from '@/Pages/Caja/components/comunes';
import { foco } from '@/Pages/Pos/components/Dialogo';

/** Motivo obligatorio, con los más comunes a un toque. */
const Motivo = ({ valor, onCambio, error, sugeridos, ejemplo }) => (
  <div>
    <label htmlFor="motivo" className="block text-[15px] font-medium text-slate-800">Motivo</label>
    <input id="motivo" type="text" maxLength={200} autoComplete="off" value={valor} placeholder={ejemplo} aria-invalid={Boolean(error)}
      aria-describedby={error ? 'motivo-error' : undefined} className={claseInput(error)} onChange={(e) => onCambio(e.target.value)} />
    <TextoError id="motivo-error">{error}</TextoError>
    <div className="mt-2 flex flex-wrap gap-2">
      {sugeridos.map((m) => (
        <button key={m} type="button" aria-pressed={valor === m} onClick={() => onCambio(m)}
          className={cn('min-h-[44px] rounded-full border px-4 text-[15px] transition-colors duration-150', foco,
            valor === m ? 'border-marca-600 bg-marca-50 font-medium text-marca-900' : 'border-slate-300 text-slate-700 hover:bg-slate-50')}>
          {m}
        </button>
      ))}
    </div>
  </div>
);

export default Motivo;
