import React from 'react';
import GuestLayout from '@/Layouts/GuestLayout';
import { Boton } from '@/Components/kit';
import CampoClave from './components/CampoClave';
import useFormulario from './components/useFormulario';

export default function ConfirmPassword() {
  const { data, setData, post, processing, errors, reset } = useFormulario({ password: '' });
  const enviar = (e) => { e.preventDefault(); post(route('password.confirm'), { onFinish: () => reset('password') }); };
  return (
    <GuestLayout titulo="Confirma que eres tú" pestana="Confirmar contraseña" detalle="Esta parte es delicada. Escribe tu contraseña para continuar.">
      <form onSubmit={enviar} className="space-y-5">
        <CampoClave name="password" value={data.password} autoComplete="current-password" autoFocus error={errors.password} alto="h-12" onChange={(e) => setData('password', e.target.value)} />
        <Boton type="submit" variante="primario" tamano="lg" cargando={processing} className="w-full">Continuar</Boton>
      </form>
    </GuestLayout>
  );
}
