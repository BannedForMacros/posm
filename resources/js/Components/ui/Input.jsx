// Compatibilidad: campo del kit con la firma anterior.
import React from 'react';
import { TextoError, claseInput } from '@/Components/kit/base';

export const Input = React.forwardRef(({ error, label, className = '', ...props }, ref) => (
  <label className="block w-full">
    {label && <span className="text-sm font-medium text-slate-800">{label}</span>}
    <input {...props} ref={ref} aria-invalid={Boolean(error)} className={claseInput(error, className)} />
    <TextoError>{error}</TextoError>
  </label>
));
Input.displayName = 'Input';
