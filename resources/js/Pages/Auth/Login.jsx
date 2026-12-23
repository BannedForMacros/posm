import React from 'react';
import { Link } from '@inertiajs/react';
import GuestLayout, { claseEnlace } from '@/Layouts/GuestLayout';
import { Boton, Campo, claseInput } from '@/Components/kit';
import CampoClave from './components/CampoClave';
import useFormulario from './components/useFormulario';

export default function Login({ status, canResetPassword }) {
  const { data, setData, post, processing, errors } = useFormulario({ email: '', password: '', remember: false });
  const enviar = (e) => { e.preventDefault(); post(route('login')); };
  return (
    <GuestLayout titulo="Ingresa a tu tienda" pestana="Iniciar sesión" estado={status}>
      <form onSubmit={enviar} className="space-y-5">
        <Campo etiqueta="Correo electrónico" error={errors.email}>
          <input type="email" value={data.email} autoComplete="email" autoFocus aria-invalid={Boolean(errors.email)} className={claseInput(errors.email, 'h-12')} onChange={(e) => setData('email', e.target.value)} />
        </Campo>
        <CampoClave value={data.password} autoComplete="current-password" error={errors.password} alto="h-12" onChange={(e) => setData('password', e.target.value)} />
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2.5 text-slate-800">
            <input type="checkbox" checked={data.remember} onChange={(e) => setData('remember', e.target.checked)} className="h-[18px] w-[18px] rounded border-slate-400 text-marca-600 focus:ring-marca-500" />
            Mantener la sesión abierta
          </label>
          {canResetPassword && <Link href={route('password.request')} className={claseEnlace}>Olvidé mi contraseña</Link>}
        </div>
        <Boton type="submit" variante="primario" tamano="lg" cargando={processing} className="w-full">Ingresar</Boton>
      </form>
      <p className="mt-8 border-t border-slate-200 pt-6 text-slate-600">¿Tu negocio aún no usa POS.M? <Link href={route('register')} className={claseEnlace}>Regístralo</Link></p>
    </GuestLayout>
  );
}
