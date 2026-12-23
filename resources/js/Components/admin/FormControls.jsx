// Compatibilidad: controles del kit con la firma anterior del panel de administración.
import React from 'react';
import { cn } from '@/lib/utils';
import { Interruptor, TextoError, claseInput } from '@/Components/kit/base';

export const Field = ({ label, htmlFor, error, hint, required, children, className }) => (
  <div className={cn('min-w-0', className)}>
    {label && <label htmlFor={htmlFor} className="block text-sm font-medium text-slate-800">{label}{required && <span className="text-marca-700"> *</span>}</label>}
    {children}
    {hint && !error && <p className="mt-1.5 text-sm text-slate-600">{hint}</p>}
    <TextoError>{error}</TextoError>
  </div>
);

export const TextInput = React.forwardRef(({ className, error, ...props }, ref) => <input ref={ref} {...props} className={claseInput(error, className)} />);
TextInput.displayName = 'TextInput';

export const Select = React.forwardRef(({ className, error, children, ...props }, ref) => <select ref={ref} {...props} className={claseInput(error, cn('cursor-pointer pr-9', className))}>{children}</select>);
Select.displayName = 'Select';

export const Textarea = React.forwardRef(({ className, error, ...props }, ref) => <textarea ref={ref} {...props} className={claseInput(error, cn('h-auto min-h-[92px] resize-y py-2.5', className))} />);
Textarea.displayName = 'Textarea';

export const Toggle = ({ checked, onChange, label, description, disabled = false }) => (
  <Interruptor activo={checked} onCambio={onChange} etiqueta={label} ayuda={description} disabled={disabled} className="rounded-xl border border-slate-200 bg-slate-50 p-4" />
);
