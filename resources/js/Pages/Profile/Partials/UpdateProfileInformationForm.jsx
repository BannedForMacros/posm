import React from 'react';
import { router, usePage } from '@inertiajs/react';
import { Aviso, Boton, Campo, Tarjeta, claseInput, foco, toast } from '@/Components/kit';
import { cn } from '@/lib/utils';
import useFormulario from '@/Pages/Auth/components/useFormulario';

export default function UpdateProfileInformationForm({ mustVerifyEmail, status }) {
  const { user } = usePage().props.auth;
  const { data, setData, patch, errors, processing, isDirty, setDefaults } = useFormulario({ name: user.name, email: user.email });
  const guardar = (e) => { e.preventDefault(); patch(route('profile.update'), { preserveScroll: true, onSuccess: () => { setDefaults(); toast('Datos guardados'); } }); };
  return (
    <Tarjeta titulo="Tus datos">
      <form onSubmit={guardar} className="space-y-5">
        <Campo etiqueta="Nombre" ayuda="Así figuras en tus turnos y movimientos de caja." error={errors.name}>
          <input value={data.name} required autoComplete="name" onChange={(e) => setData('name', e.target.value)} aria-invalid={Boolean(errors.name)} className={claseInput(errors.name)} />
        </Campo>
        <Campo etiqueta="Correo electrónico" ayuda="Con él ingresas. Si lo cambias, usa el nuevo la próxima vez." error={errors.email}>
          <input type="email" value={data.email} required autoComplete="username" onChange={(e) => setData('email', e.target.value)} aria-invalid={Boolean(errors.email)} className={claseInput(errors.email)} />
        </Campo>
        {mustVerifyEmail && user.email_verified_at === null && (
          <Aviso tono={status === 'verification-link-sent' ? 'bien' : 'alerta'} acciones={<button type="button" onClick={() => router.post(route('verification.send'))} className={cn('min-h-[36px] rounded-lg px-2 font-semibold underline', foco)}>Enviar enlace</button>}>
            {status === 'verification-link-sent' ? 'Te enviamos un enlace nuevo a tu correo.' : 'Falta confirmar tu correo.'}
          </Aviso>
        )}
        <Boton type="submit" variante="primario" cargando={processing} disabled={!isDirty}>Guardar datos</Boton>
      </form>
    </Tarjeta>
  );
}
