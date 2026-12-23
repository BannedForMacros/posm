import React, { useRef } from 'react';
import { Boton, Tarjeta, toast } from '@/Components/kit';
import CampoClave from '@/Pages/Auth/components/CampoClave';
import useFormulario from '@/Pages/Auth/components/useFormulario';

export default function UpdatePasswordForm() {
  const actual = useRef();
  const nueva = useRef();
  const { data, setData, errors, put, reset, processing } = useFormulario({ current_password: '', password: '', password_confirmation: '' });
  const guardar = (e) => {
    e.preventDefault();
    put(route('password.update'), {
      preserveScroll: true,
      onSuccess: () => { reset(); toast('Contraseña cambiada'); },
      onError: (err) => {
        if (err.password) { reset('password', 'password_confirmation'); nueva.current.focus(); }
        if (err.current_password) { reset('current_password'); actual.current.focus(); }
      },
    });
  };
  return (
    <Tarjeta titulo="Cambiar contraseña">
      <form onSubmit={guardar} className="space-y-5">
        <CampoClave ref={actual} etiqueta="Contraseña actual" value={data.current_password} autoComplete="current-password" onChange={(e) => setData('current_password', e.target.value)} error={errors.current_password} />
        <CampoClave ref={nueva} etiqueta="Contraseña nueva" value={data.password} autoComplete="new-password" ayuda="Mínimo 8 caracteres. Que no sea la misma de otra página." onChange={(e) => setData('password', e.target.value)} error={errors.password} />
        <CampoClave etiqueta="Repite la contraseña nueva" value={data.password_confirmation} autoComplete="new-password" onChange={(e) => setData('password_confirmation', e.target.value)} error={errors.password_confirmation} />
        <Boton type="submit" variante="primario" cargando={processing} disabled={!data.current_password || !data.password}>Cambiar contraseña</Boton>
      </form>
    </Tarjeta>
  );
}
