// Contraseña con botón para verla: en el celular se escribe a ciegas y se falla mucho.
import React, { useId, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { TextoError, claseInput, foco } from '@/Components/kit';
import { cn } from '@/lib/utils';

const CampoClave = React.forwardRef(({ etiqueta = 'Contraseña', ayuda, error, opcional = false, accion, className, alto, ...props }, ref) => {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const Icono = visible ? EyeOff : Eye;
  return (
    <div className={cn('min-w-0', className)}>
      <div className="flex h-[1.4rem] items-center justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium text-slate-800">{etiqueta}{opcional && <span className="font-normal text-slate-500"> (opcional)</span>}</label>
        {accion}
      </div>
      <div className="relative">
        <input ref={ref} id={id} type={visible ? 'text' : 'password'} aria-invalid={Boolean(error)} aria-describedby={error || ayuda ? `${id}-nota` : undefined} className={claseInput(error, cn('pr-12', alto))} {...props} />
        <button type="button" onClick={() => setVisible((v) => !v)} aria-label={visible ? 'Ocultar la contraseña' : 'Ver la contraseña'} aria-pressed={visible}
          className={cn('absolute right-1 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-slate-500 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-950', foco)}>
          <Icono className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>
      </div>
      {error ? <TextoError id={`${id}-nota`}>{error}</TextoError> : ayuda && <p id={`${id}-nota`} className="mt-1.5 text-sm text-slate-600">{ayuda}</p>}
    </div>
  );
});
CampoClave.displayName = 'CampoClave';
export default CampoClave;
