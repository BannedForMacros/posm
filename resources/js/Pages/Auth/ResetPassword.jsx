import React from 'react';
import { Link } from '@inertiajs/react';
import GuestLayout, { claseEnlace } from '@/Layouts/GuestLayout';
import { Boton, Campo, claseInput } from '@/Components/kit';
import CampoClave from './components/CampoClave';
import useFormulario from './components/useFormulario';

export default function ResetPassword({ token, email }) {
  const { data, setData, post, processing, errors, reset } = useFormulario({ token, email, password: '', password_confirmation: '' });
  const enviar = (e) => { e.preventDefault(); post(route('password.store'), { onFinish: () => reset('password', 'password_confirmation') }); };
  return (
    <GuestLayout titulo="Crea tu contraseña nueva" detalle="Desde ahora ingresarás con ella en todos tus equipos.">
      <form onSubmit={enviar} className="space-y-5">
        <Campo etiqueta="Correo electrónico" error={errors.email}>
          <input type="email" name="email" value={data.email ?? ''} autoComplete="username" aria-invalid={Boolean(errors.email)} className={claseInput(errors.email, 'h-12')} onChange={(e) => setData('email', e.target.value)} />
        </Campo>
        <CampoClave etiqueta="Contraseña nueva" name="password" value={data.password} autoComplete="new-password" autoFocus ayuda="Mínimo 8 caracteres." error={errors.password} alto="h-12" onChange={(e) => setData('password', e.target.value)} />
        <CampoClave etiqueta="Repite la contraseña" name="password_confirmation" value={data.password_confirmation} autoComplete="new-password" error={errors.password_confirmation} alto="h-12" onChange={(e) => setData('password_confirmation', e.target.value)} />
        <Boton type="submit" variante="primario" tamano="lg" cargando={processing} className="w-full">Guardar contraseña</Boton>
      </form>
      <p className="mt-8 border-t border-slate-200 pt-6 text-slate-600">¿El enlace venció? <Link href={route('password.request')} className={claseEnlace}>Pide uno nuevo</Link></p>
    </GuestLayout>
  );
}
