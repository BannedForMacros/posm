import React from 'react';
import { Link } from '@inertiajs/react';
import GuestLayout, { claseEnlace } from '@/Layouts/GuestLayout';
import { Boton, Campo, claseInput } from '@/Components/kit';
import useFormulario from './components/useFormulario';

export default function ForgotPassword({ status }) {
  const { data, setData, post, processing, errors } = useFormulario({ email: '' });
  const enviar = (e) => { e.preventDefault(); post(route('password.email')); };
  return (
    <GuestLayout titulo="Recupera tu contraseña" estado={status} detalle="Escribe el correo de tu cuenta y te enviaremos un enlace para crear una contraseña nueva.">
      <form onSubmit={enviar} className="space-y-5">
        <Campo etiqueta="Correo electrónico" error={errors.email}>
          <input type="email" name="email" value={data.email} autoComplete="email" autoFocus aria-invalid={Boolean(errors.email)} className={claseInput(errors.email, 'h-12')} onChange={(e) => setData('email', e.target.value)} />
        </Campo>
        <Boton type="submit" variante="primario" tamano="lg" cargando={processing} className="w-full">{status ? 'Enviar otra vez' : 'Enviar enlace'}</Boton>
      </form>
      <p className="mt-8 border-t border-slate-200 pt-6 text-slate-600">¿La recordaste? <Link href={route('login')} className={claseEnlace}>Vuelve a ingresar</Link></p>
    </GuestLayout>
  );
}
