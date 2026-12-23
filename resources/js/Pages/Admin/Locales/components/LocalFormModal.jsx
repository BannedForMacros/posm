import React, { useEffect } from 'react';
import { Boton, Campo, Interruptor, Modal, claseInput } from '@/Components/kit';
import useFormulario from '@/Pages/Auth/components/useFormulario';

const VACIO = { empresa_id: '', nombre: '', direccion: '', estado: true };

/** `empresaFija`: se abre desde la ficha de una empresa, así que no se pregunta a cuál pertenece. */
export default function LocalFormModal({ open, onClose, local = null, empresas = [], empresaFija = null }) {
  const editando = Boolean(local?.id);
  const form = useFormulario(VACIO);
  const { data, errors, processing } = form;
  const empresa = empresaFija ?? (editando ? empresas.find((e) => e.id === local.empresa_id) : null);

  useEffect(() => {
    if (!open) return;
    form.clearErrors();
    form.setData(editando
      ? { empresa_id: String(local.empresa_id ?? ''), nombre: local.nombre ?? '', direccion: local.direccion ?? '', estado: Boolean(local.estado) }
      : { ...VACIO, empresa_id: String(empresaFija?.id ?? (empresas.length === 1 ? empresas[0].id : '')) });
  }, [open, local?.id, empresaFija?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const guardar = (e) => {
    e.preventDefault();
    const opciones = { preserveScroll: true, onSuccess: () => onClose() };
    if (editando) form.put(`/admin/locales/${local.id}`, opciones);
    else form.post('/admin/locales', opciones);
  };

  return (
    <Modal abierto={open} onCerrar={onClose} bloqueado={processing} titulo={editando ? 'Editar local' : 'Nuevo local'} detalle={empresa ? `De ${empresa.nombre}` : 'Cada local pertenece a una empresa.'}
      pie={<><Boton onClick={onClose} disabled={processing}>Cancelar</Boton><Boton type="submit" form="form-local" variante="primario" cargando={processing}>{editando ? 'Guardar cambios' : 'Crear local'}</Boton></>}>
      <form id="form-local" onSubmit={guardar} className="space-y-5">
        {!empresaFija && !editando && (
          <Campo etiqueta="Empresa" ayuda="El local no se podrá pasar a otra empresa." error={errors.empresa_id}>
            <select value={data.empresa_id} onChange={(e) => form.setData('empresa_id', e.target.value)} aria-invalid={Boolean(errors.empresa_id)} className={claseInput(errors.empresa_id)}>
              <option value="">Elige una empresa</option>
              {empresas.map((e) => <option key={e.id} value={e.id}>{e.nombre} · {e.ruc}</option>)}
            </select>
          </Campo>
        )}
        <Campo etiqueta="Nombre del local" error={errors.nombre}>
          <input value={data.nombre} onChange={(e) => form.setData('nombre', e.target.value)} placeholder="Local Centro" aria-invalid={Boolean(errors.nombre)} className={claseInput(errors.nombre)} />
        </Campo>
        <Campo etiqueta="Dirección" opcional error={errors.direccion}>
          <input value={data.direccion} onChange={(e) => form.setData('direccion', e.target.value)} placeholder="Jr. Comercio 456" aria-invalid={Boolean(errors.direccion)} className={claseInput(errors.direccion)} />
        </Campo>
        <Interruptor activo={data.estado} onCambio={(v) => form.setData('estado', v)} etiqueta="Local activo" ayuda="Un local inactivo deja de estar disponible para operaciones nuevas." />
      </form>
    </Modal>
  );
}
