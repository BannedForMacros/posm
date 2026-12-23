import React, { useEffect, useMemo, useState } from 'react';
import { UserPlus } from 'lucide-react';
import { Boton, Buscador, Modal, Pestanas, TextoError, Vacio, foco } from '@/Components/kit';
import { cn } from '@/lib/utils';
import { Identidad } from '../../components/comunes';
import useFormulario from '@/Pages/Auth/components/useFormulario';

const EXPLICA = { operador: 'Vende y lleva su caja. No cambia precios ni la configuración.', admin: 'Además configura las cajas, cambia precios, ve los reportes y autoriza lo que pasa de los límites.' };

export default function AsignarUsuarioModal({ abierto, onCerrar, empresa, disponibles }) {
  const form = useFormulario({ user_id: '', rol: 'operador' });
  const [buscar, setBuscar] = useState('');
  useEffect(() => { if (abierto) { form.reset(); form.clearErrors(); setBuscar(''); } }, [abierto]); // eslint-disable-line react-hooks/exhaustive-deps
  const lista = useMemo(() => { const t = buscar.trim().toLowerCase(); return t ? disponibles.filter((u) => `${u.name} ${u.email}`.toLowerCase().includes(t)) : disponibles; }, [buscar, disponibles]);
  const guardar = (e) => { e.preventDefault(); form.post(`/admin/empresas/${empresa.id}/usuarios`, { preserveScroll: true, onSuccess: onCerrar }); };

  return (
    <Modal abierto={abierto} onCerrar={onCerrar} bloqueado={form.processing} titulo="Agregar usuario" detalle={`Podrá entrar a ${empresa.nombre}.`}
      pie={disponibles.length > 0 && <><Boton onClick={onCerrar} disabled={form.processing}>Cancelar</Boton><Boton type="submit" form="form-asignar" variante="primario" cargando={form.processing}>Agregar a la empresa</Boton></>}>
      {disponibles.length === 0 ? (
        <Vacio icono={UserPlus} className="py-6" titulo="Todos los usuarios ya están aquí" detalle="Para sumar a alguien más, crea primero su usuario."><Boton href="/admin/usuarios?nuevo=1" variante="primario" icono={UserPlus}>Nuevo usuario</Boton></Vacio>
      ) : (
        <form id="form-asignar" onSubmit={guardar} className="space-y-5">
          <div>
            <Buscador valor={buscar} onCambio={setBuscar} placeholder="Buscar por nombre o correo" className="sm:w-full" />
            <div role="radiogroup" aria-label="Usuario" className="barra-fina mt-2 max-h-64 overflow-y-auto rounded-control border border-slate-200">
              {lista.map((u) => (
                <label key={u.id} className={cn('flex cursor-pointer items-center gap-3 border-b border-slate-100 px-3 py-1.5 last:border-0 hover:bg-slate-50', form.data.user_id === u.id && 'bg-marca-50 hover:bg-marca-50')}>
                  <div className="min-w-0 flex-1"><Identidad persona nombre={u.name} detalle={u.email} /></div>
                  <input type="radio" name="usuario" checked={form.data.user_id === u.id} onChange={() => form.setData('user_id', u.id)} className={cn('h-5 w-5 border-slate-400 text-marca-600', foco)} />
                </label>
              ))}
              {lista.length === 0 && <p className="px-4 py-8 text-center text-slate-600">Nadie coincide con «{buscar}».</p>}
            </div>
            <TextoError>{form.errors.user_id && 'Elige a quién agregar.'}</TextoError>
          </div>
          <div>
            <p className="mb-1.5 text-sm font-medium text-slate-800">Rol</p>
            <Pestanas etiqueta="Rol en la empresa" valor={form.data.rol} onCambio={(v) => form.setData('rol', v)} opciones={[{ valor: 'operador', nombre: 'Operador' }, { valor: 'admin', nombre: 'Administrador' }]} />
            <p className="mt-2 text-sm text-slate-600">{EXPLICA[form.data.rol]}</p>
            <TextoError>{form.errors.rol}</TextoError>
          </div>
        </form>
      )}
    </Modal>
  );
}
