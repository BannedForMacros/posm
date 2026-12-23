import React from 'react';
import { router, useForm, usePage } from '@inertiajs/react';
import { LogOut } from 'lucide-react';
import GuestLayout from '@/Layouts/GuestLayout';
import { Boton } from '@/Components/kit';

export default function VerifyEmail({ status }) {
  const { post, processing } = useForm({});
  const correo = usePage().props.auth?.user?.email;
  const enviar = (e) => { e.preventDefault(); post(route('verification.send')); };
  return (
    <GuestLayout titulo="Confirma tu correo" estado={status === 'verification-link-sent' ? 'Te enviamos un enlace nuevo.' : undefined}
      detalle={<>Abre el enlace que enviamos a <strong className="break-all font-semibold text-slate-950">{correo ?? 'tu correo'}</strong>. Si no lo ves, revisa la carpeta de no deseados o pide otro.</>}
      accion={<Boton variante="suave" icono={LogOut} onClick={() => router.post(route('logout'))}>Cerrar sesión</Boton>}>
      <form onSubmit={enviar}><Boton type="submit" variante="primario" tamano="lg" cargando={processing} className="w-full">Enviar otro enlace</Boton></form>
    </GuestLayout>
  );
}
