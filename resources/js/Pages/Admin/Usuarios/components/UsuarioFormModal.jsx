import React, { useEffect } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Boton, BotonIcono, Campo, Interruptor, Modal, TextoError, claseInput } from '@/Components/kit';
import CampoClave from '@/Pages/Auth/components/CampoClave';
import useFormulario from '@/Pages/Auth/components/useFormulario';

const VACIO = { name: '', email: '', password: '', password_confirmation: '', is_superadmin: false, activo: true, empresas: [] };

export default function UsuarioFormModal({ open, onClose, usuario = null, empresas = [] }) {
  const editando = Boolean(usuario?.id);
  const form = useFormulario(VACIO);
  const { data, errors, processing } = form;

  useEffect(() => {
    if (!open) return;
    form.clearErrors();
    form.setData(editando
      ? { ...VACIO, name: usuario.name ?? '', email: usuario.email ?? '', is_superadmin: Boolean(usuario.is_superadmin), activo: Boolean(usuario.activo), empresas: (usuario.empresas ?? []).map((e) => ({ id: Number(e.id), rol: e.rol ?? 'operador' })) }
      : VACIO);
  }, [open, usuario?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const elegidas = data.empresas.map((e) => Number(e.id));
  const libres = empresas.filter((e) => !elegidas.includes(e.id));
  const agregar = () => libres[0] && form.setData('empresas', [...data.empresas, { id: libres[0].id, rol: 'operador' }]);
  const cambiar = (i, campo, valor) => form.setData('empresas', data.empresas.map((e, j) => (j === i ? { ...e, [campo]: valor } : e)));
  const quitar = (i) => form.setData('empresas', data.empresas.filter((_, j) => j !== i));
  const errorEmpresas = errors.empresas ?? Object.entries(errors).find(([k]) => k.startsWith('empresas.'))?.[1];

  const guardar = (e) => {
    e.preventDefault();
    const opciones = { preserveScroll: true, onSuccess: () => onClose() };
    if (editando) form.put(`/admin/usuarios/${usuario.id}`, opciones);
    else form.post('/admin/usuarios', opciones);
  };

  return (
    <Modal abierto={open} onCerrar={onClose} bloqueado={processing} ancho="lg" titulo={editando ? 'Editar usuario' : 'Nuevo usuario'}
      detalle={editando ? undefined : 'Ingresará con el correo y la contraseña que pongas aquí.'}
      pie={<><Boton onClick={onClose} disabled={processing}>Cancelar</Boton><Boton type="submit" form="form-usuario" variante="primario" cargando={processing}>{editando ? 'Guardar cambios' : 'Crear usuario'}</Boton></>}>
      <form id="form-usuario" onSubmit={guardar} className="space-y-6">
        <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
          <Campo etiqueta="Nombre completo" error={errors.name}>
            <input value={data.name} onChange={(e) => form.setData('name', e.target.value)} aria-invalid={Boolean(errors.name)} className={claseInput(errors.name)} />
          </Campo>
          <Campo etiqueta="Correo" error={errors.email}>
            <input type="email" autoComplete="off" value={data.email} onChange={(e) => form.setData('email', e.target.value)} aria-invalid={Boolean(errors.email)} className={claseInput(errors.email)} />
          </Campo>
          <CampoClave etiqueta={editando ? 'Contraseña nueva' : 'Contraseña'} opcional={editando} autoComplete="new-password" value={data.password} onChange={(e) => form.setData('password', e.target.value)} error={errors.password}
            ayuda={editando ? 'Déjala vacía para no cambiarla.' : 'Mínimo 8 caracteres.'} />
          <CampoClave etiqueta="Repite la contraseña" opcional={editando} autoComplete="new-password" value={data.password_confirmation} onChange={(e) => form.setData('password_confirmation', e.target.value)} error={errors.password_confirmation} />
        </div>

        <section className="border-t border-slate-200 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0"><h3 className="text-base font-semibold text-slate-950">Empresas donde trabaja</h3><p className="text-sm text-slate-600">Puede estar en varias, con un rol distinto en cada una.</p></div>
            <Boton tamano="sm" icono={Plus} onClick={agregar} disabled={libres.length === 0}>Agregar empresa</Boton>
          </div>
          {data.empresas.length === 0 && <p className="mt-3 rounded-control bg-amber-50 px-4 py-3 text-amber-950">{data.is_superadmin ? 'No hace falta: un superadministrador entra a todas.' : 'Sin una empresa podrá iniciar sesión, pero no vender ni ver nada.'}</p>}
          <ul className="mt-3 space-y-2">
            {data.empresas.map((fila, i) => (
              <li key={fila.id} className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
                <select aria-label="Empresa" value={fila.id} onChange={(e) => cambiar(i, 'id', Number(e.target.value))} className={claseInput(false, 'mt-0 min-w-0 basis-full sm:flex-1 sm:basis-auto')}>
                  {empresas.map((e) => <option key={e.id} value={e.id} disabled={e.id !== Number(fila.id) && elegidas.includes(e.id)}>{e.nombre} · {e.ruc}{!e.estado ? ' (inactiva)' : ''}</option>)}
                </select>
                <select aria-label="Rol en la empresa" value={fila.rol} onChange={(e) => cambiar(i, 'rol', e.target.value)} className={claseInput(false, 'mt-0 w-auto flex-1 sm:w-44 sm:flex-none')}>
                  <option value="operador">Operador</option><option value="admin">Administrador</option>
                </select>
                <BotonIcono icono={Trash2} etiqueta="Quitar esta empresa" tono="peligro" onClick={() => quitar(i)} />
              </li>
            ))}
          </ul>
          <TextoError>{errorEmpresas}</TextoError>
        </section>

        <section className="grid gap-5 border-t border-slate-200 pt-5 sm:grid-cols-2">
          <div><Interruptor activo={data.activo} onCambio={(v) => form.setData('activo', v)} etiqueta="Usuario activo" ayuda="Si lo desactivas, no podrá iniciar sesión." /><TextoError>{errors.activo}</TextoError></div>
          <div><Interruptor activo={data.is_superadmin} onCambio={(v) => form.setData('is_superadmin', v)} etiqueta="Superadministrador" ayuda="Entra a todas las empresas y a esta administración." /><TextoError>{errors.is_superadmin}</TextoError></div>
        </section>
      </form>
    </Modal>
  );
}
