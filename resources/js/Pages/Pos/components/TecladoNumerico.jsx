import React from 'react';
import { Delete } from 'lucide-react';
import { cn } from '@/lib/utils';
import { foco } from './Dialogo';

const TECLAS = ['7', '8', '9', '4', '5', '6', '1', '2', '3', '.', '0', 'borrar'];

/** Evita que tocar un botón le quite el foco al monto: así Enter siempre confirma. */
export const sinRobarFoco = (e) => e.preventDefault();

/** @param sinPunto para códigos: solo dígitos */
const TecladoNumerico = ({ onTecla, sinPunto = false, className }) => (
  <div className={cn('grid grid-cols-3 gap-2', className)} role="group" aria-label="Teclado numérico">
    {TECLAS.map((t) => (sinPunto && t === '.' ? <span key={t} /> : (
      <button
        key={t}
        type="button"
        onMouseDown={sinRobarFoco}
        onClick={() => onTecla(t)}
        aria-label={t === 'borrar' ? 'Borrar' : t === '.' ? 'Punto decimal' : t}
        className={cn(
          'flex h-14 select-none items-center justify-center rounded-xl bg-slate-100 text-2xl font-semibold tabular-nums text-slate-950 transition-[background-color,transform] duration-100 hover:bg-slate-200 active:scale-95 active:bg-slate-300',
          foco
        )}
      >
        {t === 'borrar' ? <Delete className="h-6 w-6" /> : t}
      </button>
    )))}
  </div>
);

export default TecladoNumerico;
