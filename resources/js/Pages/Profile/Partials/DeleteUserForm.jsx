import React, { useRef, useState } from 'react';
import { Boton, Modal, claseTarjeta } from '@/Components/kit';
import { cn } from '@/lib/utils';
import CampoClave from '@/Pages/Auth/components/CampoClave';
import useFormulario from '@/Pages/Auth/components/useFormulario';

export default function DeleteUserForm() {
  const [abierto, setAbierto] = useState(false);
  const clave = useRef();
  const { data, setData, delete: borrar, processing, reset, errors, clearErrors } = useFormulario({ password: '' });
  const cerrar = () => { setAbierto(false); clearErrors(); reset(); };
  const eliminar = (e) => {
    e.preventDefault();
    borrar(route('profile.destroy'), { preserveScroll: true, onSuccess: cerrar, onError: () => clave.current?.focus(), onFinish: () => reset() });
  };
  return (
    <section className={cn(claseTarjeta, 'flex flex-wrap items-center justify-between gap-4 px-5 py-4')}>
      <div className="min-w-0"><h2 className="text-[17px] font-semibold text-slate-950">Eliminar mi cuenta</h2><p className="text-slate-600">Dejas de poder ingresar. Las ventas y los datos de la empresa se quedan.</p></div>
      <Boton onClick={() => setAbierto(true)} className="text-red-700 hover:border-red-300 hover:bg-red-50">Eliminar cuenta</Boton>
      <Modal abierto={abierto} onCerrar={cerrar} bloqueado={processing} ancho="sm" titulo="¿Eliminar tu cuenta?" initialFocus={clave}
        pie={<><Boton onClick={cerrar} disabled={processing}>Cancelar</Boton><Boton type="submit" form="form-eliminar-cuenta" variante="peligro" cargando={processing}>Eliminar mi cuenta</Boton></>}>
        <form id="form-eliminar-cuenta" onSubmit={eliminar} className="space-y-5">
          <p className="text-slate-700">Esto no se puede deshacer. Escribe tu contraseña para confirmar que eres tú.</p>
          <CampoClave ref={clave} value={data.password} autoComplete="current-password" onChange={(e) => setData('password', e.target.value)} error={errors.password} />
        </form>
      </Modal>
    </section>
  );
}
