// Registrar o editar un proveedor. El RUC no cambia una vez registrado.
import React, { useEffect, useState } from 'react';
import { AvisoError, Boton, Campo, Modal, claseInput, toast } from '@/Components/kit';
import { pedir } from '@/Pages/Caja/utils/caja';

const VACIO = { ruc: '', razon_social: '', direccion: '', telefono: '', email: '' };

const ProveedorModal = ({ abierto, proveedor = null, onCerrar, onGuardado }) => {
  const editando = Boolean(proveedor);
  const [v, setV] = useState(VACIO);
  const [errores, setErrores] = useState({});
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!abierto) return;
    setV(Object.fromEntries(Object.keys(VACIO).map((k) => [k, proveedor?.[k] ?? ''])));
    setErrores({});
  }, [abierto, proveedor]);

  const guardar = async (e) => {
    e.preventDefault();
    if (guardando) return;
    const locales = {};
    if (!editando && v.ruc.length !== 11) locales.ruc = 'El RUC tiene 11 dígitos.';
    if (!v.razon_social.trim()) locales.razon_social = 'Escribe la razón social.';
    setErrores(locales);
    if (Object.keys(locales).length) return;
    setGuardando(true);
    const { ruc, ...resto } = v;
    const r = await pedir(editando ? `/api/proveedores/${proveedor.id}` : '/api/proveedores', { metodo: editando ? 'PUT' : 'POST', cuerpo: editando ? resto : { ruc, ...resto } });
    setGuardando(false);
    if (!r.ok) {
      // El largo ya se revisó aquí: si el servidor rechaza el RUC es porque está repetido (su mensaje llega en inglés).
      const suyos = r.errores.ruc ? { ...r.errores, ruc: 'Ya tienes un proveedor con ese RUC.' } : r.errores;
      setErrores(Object.keys(suyos).length ? suyos : { general: r.mensaje });
      return;
    }
    toast(editando ? 'Proveedor actualizado' : 'Proveedor registrado');
    onGuardado();
  };

  const entrada = (campo, extra = {}) => (
    <input value={v[campo]} autoComplete="off" aria-invalid={Boolean(errores[campo])} className={claseInput(errores[campo], extra.clase)}
      onChange={(e) => { const valor = extra.limpiar ? extra.limpiar(e.target.value) : e.target.value; setV((p) => ({ ...p, [campo]: valor })); setErrores((p) => ({ ...p, [campo]: undefined })); }} {...extra.props} />
  );

  return (
    <Modal abierto={abierto} onCerrar={onCerrar} bloqueado={guardando} titulo={editando ? 'Editar proveedor' : 'Registrar proveedor'} detalle={editando ? `RUC ${proveedor.ruc}` : undefined} pie={(
      <>
        <Boton onClick={onCerrar} disabled={guardando}>Cancelar</Boton>
        <Boton type="submit" form="form-proveedor" variante="primario" cargando={guardando}>{guardando ? 'Guardando' : editando ? 'Guardar cambios' : 'Registrar proveedor'}</Boton>
      </>
    )}>
      <form id="form-proveedor" onSubmit={guardar} noValidate className="grid gap-4 sm:grid-cols-2">
        {errores.general && <AvisoError className="sm:col-span-2">{errores.general}</AvisoError>}
        {!editando && (
          <Campo etiqueta="RUC" error={errores.ruc}>
            {entrada('ruc', { clase: 'tabular-nums', limpiar: (t) => t.replace(/\D/g, '').slice(0, 11), props: { inputMode: 'numeric', placeholder: '11 dígitos', autoFocus: true } })}
          </Campo>
        )}
        <Campo etiqueta="Razón social" error={errores.razon_social} className="sm:col-span-2">{entrada('razon_social', { props: { maxLength: 200, autoFocus: editando } })}</Campo>
        <Campo etiqueta="Dirección" opcional error={errores.direccion} className="sm:col-span-2">{entrada('direccion', { props: { maxLength: 200 } })}</Campo>
        <Campo etiqueta="Teléfono" opcional error={errores.telefono}>{entrada('telefono', { clase: 'tabular-nums', props: { type: 'tel', maxLength: 20 } })}</Campo>
        <Campo etiqueta="Correo" opcional error={errores.email}>{entrada('email', { props: { type: 'email', maxLength: 100 } })}</Campo>
      </form>
    </Modal>
  );
};

export default ProveedorModal;
