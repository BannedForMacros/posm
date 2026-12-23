// Crear o editar un almacén. La sucursal se elige al crearlo y ya no cambia.
import React, { useEffect, useState } from 'react';
import { AvisoError, Boton, Campo, Modal, claseInput, toast } from '@/Components/kit';
import { pedir } from '@/Pages/Caja/utils/caja';
import { useLista } from '@/Pages/Compras/hooks/useCompras';

const VACIO = { sucursal_id: '', nombre: '', ubicacion: '' };

const AlmacenModal = ({ abierto, almacen = null, onCerrar, onGuardado }) => {
  const editando = Boolean(almacen);
  const [v, setV] = useState(VACIO);
  const [errores, setErrores] = useState({});
  const [guardando, setGuardando] = useState(false);
  const sucursales = useLista('/api/sucursales', abierto && !editando);

  useEffect(() => {
    if (!abierto) return;
    setV({ ...VACIO, nombre: almacen?.nombre ?? '', ubicacion: almacen?.ubicacion ?? '' });
    setErrores({});
  }, [abierto, almacen]);

  const poner = (campo) => (e) => { setV((p) => ({ ...p, [campo]: e.target.value })); setErrores((p) => ({ ...p, [campo]: undefined })); };

  const guardar = async (e) => {
    e.preventDefault();
    if (guardando) return;
    const locales = {};
    if (!editando && !v.sucursal_id) locales.sucursal_id = 'Elige la sucursal.';
    if (!v.nombre.trim()) locales.nombre = 'Ponle un nombre.';
    if (!v.ubicacion.trim()) locales.ubicacion = 'Escribe dónde queda.';
    setErrores(locales);
    if (Object.keys(locales).length) return;
    setGuardando(true);
    const r = await pedir(editando ? `/api/almacenes/${almacen.id}` : '/api/almacenes', { metodo: editando ? 'PUT' : 'POST', cuerpo: editando ? { nombre: v.nombre, ubicacion: v.ubicacion } : v });
    setGuardando(false);
    if (!r.ok) { setErrores(Object.keys(r.errores).length ? r.errores : { general: r.mensaje }); return; }
    toast(editando ? 'Almacén actualizado' : 'Almacén creado');
    onGuardado();
  };

  return (
    <Modal abierto={abierto} onCerrar={onCerrar} bloqueado={guardando} titulo={editando ? 'Editar almacén' : 'Nuevo almacén'} detalle={editando ? undefined : 'El stock se cuenta por separado en cada almacén.'} pie={(
      <>
        <Boton onClick={onCerrar} disabled={guardando}>Cancelar</Boton>
        <Boton type="submit" form="form-almacen" variante="primario" cargando={guardando}>{guardando ? 'Guardando' : editando ? 'Guardar cambios' : 'Crear almacén'}</Boton>
      </>
    )}>
      <form id="form-almacen" onSubmit={guardar} noValidate className="space-y-4">
        <AvisoError>{errores.general}</AvisoError>
        <AvisoError onReintentar={sucursales.recargar}>{!editando && sucursales.error}</AvisoError>
        <Campo etiqueta="Nombre" error={errores.nombre}>
          <input autoFocus autoComplete="off" maxLength={100} placeholder="Ej. Depósito" value={v.nombre} aria-invalid={Boolean(errores.nombre)} className={claseInput(errores.nombre)} onChange={poner('nombre')} />
        </Campo>
        {!editando && (
          <Campo etiqueta="Sucursal a la que pertenece" error={errores.sucursal_id}>
            <select value={v.sucursal_id} aria-invalid={Boolean(errores.sucursal_id)} className={claseInput(errores.sucursal_id, 'pr-9')} onChange={poner('sucursal_id')}>
              <option value="">Elige una sucursal</option>
              {sucursales.datos.map((s) => <option key={s.id} value={s.id}>{s.nombre}{s.direccion && ` (${s.direccion})`}</option>)}
            </select>
          </Campo>
        )}
        <Campo etiqueta="Ubicación" error={errores.ubicacion}>
          <input autoComplete="off" maxLength={200} placeholder="Ej. Av. España 1234, segundo piso" value={v.ubicacion} aria-invalid={Boolean(errores.ubicacion)} className={claseInput(errores.ubicacion)} onChange={poner('ubicacion')} />
        </Campo>
      </form>
    </Modal>
  );
};

export default AlmacenModal;
