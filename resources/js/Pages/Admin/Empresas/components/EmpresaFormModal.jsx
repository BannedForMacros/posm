import React, { useEffect } from 'react';
import { Boton, Campo, Interruptor, Modal, claseInput } from '@/Components/kit';
import useFormulario from '@/Pages/Auth/components/useFormulario';

const VACIO = { ruc: '', razon_social: '', nombre_comercial: '', direccion: '', telefono: '', email: '', estado: true };

export default function EmpresaFormModal({ open, onClose, empresa = null }) {
  const editando = Boolean(empresa?.id);
  const form = useFormulario(VACIO);
  const { data, errors, processing } = form;

  useEffect(() => {
    if (!open) return;
    form.clearErrors();
    form.setData(editando ? { ...Object.fromEntries(Object.keys(VACIO).map((k) => [k, empresa[k] ?? ''])), estado: Boolean(empresa.estado) } : VACIO);
  }, [open, empresa?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const guardar = (e) => {
    e.preventDefault();
    const opciones = { preserveScroll: true, onSuccess: () => onClose() };
    // En @inertiajs/react v2, transform() no es encadenable: se configura y luego se envía.
    // El RUC identifica a la empresa y no se puede modificar: al editar no se envía.
    form.transform(editando ? ({ ruc, ...resto }) => resto : (d) => d);
    if (editando) form.put(`/admin/empresas/${empresa.id}`, opciones);
    else form.post('/admin/empresas', opciones);
  };
  const entrada = (campo, props) => <input value={data[campo]} onChange={(e) => form.setData(campo, e.target.value)} aria-invalid={Boolean(errors[campo])} className={claseInput(errors[campo])} {...props} />;

  return (
    <Modal abierto={open} onCerrar={onClose} bloqueado={processing} ancho="lg" titulo={editando ? 'Editar empresa' : 'Nueva empresa'}
      detalle={editando ? `RUC ${empresa.ruc}. No se puede cambiar.` : 'Después podrás agregarle locales y usuarios.'}
      pie={<><Boton onClick={onClose} disabled={processing}>Cancelar</Boton><Boton type="submit" form="form-empresa" variante="primario" cargando={processing}>{editando ? 'Guardar cambios' : 'Crear empresa'}</Boton></>}>
      <form id="form-empresa" onSubmit={guardar} className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
        {!editando && <Campo etiqueta="RUC" ayuda={`${data.ruc.length} de 11 dígitos. No se podrá cambiar.`} error={errors.ruc}>{entrada('ruc', { inputMode: 'numeric', maxLength: 11, autoFocus: true })}</Campo>}
        <Campo etiqueta="Razón social" error={errors.razon_social}>{entrada('razon_social')}</Campo>
        <Campo etiqueta="Nombre comercial" opcional ayuda="Es el que se ve en el sistema." error={errors.nombre_comercial}>{entrada('nombre_comercial')}</Campo>
        <Campo etiqueta="Teléfono" opcional error={errors.telefono}>{entrada('telefono', { type: 'tel' })}</Campo>
        <Campo etiqueta="Correo" opcional error={errors.email}>{entrada('email', { type: 'email' })}</Campo>
        <Campo etiqueta="Dirección" opcional error={errors.direccion} className={editando ? 'sm:col-span-2' : undefined}>{entrada('direccion')}</Campo>
        <Interruptor activo={data.estado} onCambio={(v) => form.setData('estado', v)} etiqueta="Empresa activa" ayuda="Si la desactivas, sus usuarios no podrán entrar a ella." className="sm:col-span-2" />
      </form>
    </Modal>
  );
}
