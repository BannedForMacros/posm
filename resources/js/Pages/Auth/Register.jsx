import React from 'react';
import { Link } from '@inertiajs/react';
import GuestLayout, { claseEnlace } from '@/Layouts/GuestLayout';
import { Boton, Campo, claseInput } from '@/Components/kit';
import CampoClave from './components/CampoClave';
import useFormulario from './components/useFormulario';

export default function Register() {
  const { data, setData, post, processing, errors } = useFormulario({ name: '', email: '', ruc: '', password: '', password_confirmation: '' });
  const enviar = (e) => { e.preventDefault(); post(route('register')); };
  return (
    <GuestLayout titulo="Registra tu negocio" pestana="Crear cuenta" ancho="max-w-[480px]" detalle="Con tu RUC creamos la empresa y quedas como su administrador. Luego cargas tus productos y abres tu caja.">
      <form onSubmit={enviar} className="grid gap-5 sm:grid-cols-2">
        <Campo etiqueta="Nombre o razón social" ayuda="Tu cuenta y tu empresa empiezan con este nombre." error={errors.name} className="sm:col-span-2">
          <input type="text" name="name" value={data.name} autoComplete="organization" autoFocus aria-invalid={Boolean(errors.name)} className={claseInput(errors.name, 'h-12')} onChange={(e) => setData('name', e.target.value)} />
        </Campo>
        <Campo etiqueta="RUC" ayuda={`${data.ruc.length} de 11 dígitos`} error={errors.ruc}>
          <input type="text" name="ruc" value={data.ruc} inputMode="numeric" autoComplete="off" aria-invalid={Boolean(errors.ruc)} className={claseInput(errors.ruc, 'h-12 tabular-nums')} onChange={(e) => setData('ruc', e.target.value.trim())} />
        </Campo>
        <Campo etiqueta="Correo electrónico" ayuda="Con él vas a ingresar." error={errors.email}>
          <input type="email" name="email" value={data.email} autoComplete="email" aria-invalid={Boolean(errors.email)} className={claseInput(errors.email, 'h-12')} onChange={(e) => setData('email', e.target.value)} />
        </Campo>
        <CampoClave name="password" value={data.password} autoComplete="new-password" ayuda="Mínimo 8 caracteres." error={errors.password} alto="h-12" onChange={(e) => setData('password', e.target.value)} />
        <CampoClave etiqueta="Repite la contraseña" name="password_confirmation" value={data.password_confirmation} autoComplete="new-password" error={errors.password_confirmation} alto="h-12" onChange={(e) => setData('password_confirmation', e.target.value)} />
        <Boton type="submit" variante="primario" tamano="lg" cargando={processing} className="mt-1 w-full sm:col-span-2">Crear cuenta y empresa</Boton>
      </form>
      <div className="mt-8 space-y-2 border-t border-slate-200 pt-6 text-slate-600">
        <p>¿Ya tienes cuenta? <Link href={route('login')} className={claseEnlace}>Ingresa</Link></p>
        <p>¿Trabajas en una tienda que ya usa POS.M? No te registres aquí: pide que creen tu usuario.</p>
      </div>
    </GuestLayout>
  );
}
