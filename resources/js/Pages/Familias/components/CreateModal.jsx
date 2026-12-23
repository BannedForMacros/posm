// Crear / editar familia o subfamilia. El código lo asigna el sistema.
import React, { useEffect, useId, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { AvisoError, Boton, Campo, Modal, Pestanas, claseInput } from '@/Components/kit';

/**
 * @param editar   fila a editar (null = crear)
 * @param padre    código de familia preseleccionado para crear una subfamilia
 * @param familias filas de familia de 3 dígitos (posibles padres)
 * @param onGuardar (datos) => Promise<{ ok, errors, message }>
 * @param onEliminar (fila) => Promise<boolean>
 */
export const CreateModal = ({ isOpen, onClose, editar = null, padre = null, familias = [], onGuardar, onEliminar }) => {
  const esEdicion = Boolean(editar);
  const idForm = useId();
  const [tipo, setTipo] = useState('familia');
  const [nombre, setNombre] = useState('');
  const [codPadre, setCodPadre] = useState('');
  const [errores, setErrores] = useState({});
  const [errorGeneral, setErrorGeneral] = useState('');
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const sub = esEdicion ? editar.codfamilia.length === 6 : Boolean(padre);
    setTipo(sub ? 'subfamilia' : 'familia');
    setNombre(esEdicion ? (sub ? editar.subfamilia : editar.familia) ?? '' : '');
    setCodPadre(esEdicion ? editar.codfamilia.slice(0, 3) : padre ?? '');
    setErrores({});
    setErrorGeneral('');
  }, [isOpen, editar, padre, esEdicion]);

  const campoNombre = tipo === 'familia' ? 'familia' : 'subfamilia';

  const guardar = async (e) => {
    e?.preventDefault();
    if (guardando) return;
    const limpio = nombre.trim().replace(/\s+/g, ' ');
    const locales = {};
    if (tipo === 'subfamilia' && !esEdicion && !codPadre) locales.codfamilia_padre = 'Elige la familia a la que pertenece.';
    if (!limpio) locales[campoNombre] = `Escribe el nombre de la ${tipo}.`;
    if (Object.keys(locales).length) return setErrores(locales);

    const datos = esEdicion
      ? { [campoNombre]: limpio }
      : tipo === 'familia'
        ? { tipo, familia: limpio }
        : { tipo, codfamilia_padre: codPadre, subfamilia: limpio };

    setGuardando(true);
    setErrorGeneral('');
    const res = await onGuardar(datos);
    setGuardando(false);
    if (res.ok) return onClose();
    setErrores(res.errors ?? {});
    if (!res.errors || !Object.keys(res.errors).length) setErrorGeneral(res.message);
  };

  const nombrePadre = familias.find((f) => f.codfamilia === codPadre)?.familia;
  const ayuda = esEdicion
    ? tipo === 'familia' ? 'El nuevo nombre también se aplica a sus subfamilias.' : null
    : `El código se asigna solo${tipo === 'subfamilia' && nombrePadre ? `, dentro de ${nombrePadre}` : ''}.`;

  return (
    <Modal
      abierto={isOpen}
      onCerrar={onClose}
      bloqueado={guardando}
      ancho="sm"
      titulo={esEdicion ? `Editar ${tipo}` : tipo === 'familia' ? 'Nueva familia' : 'Nueva subfamilia'}
      detalle={esEdicion ? `Código ${editar.codfamilia}${tipo === 'subfamilia' ? ` · ${editar.familia}` : ''}` : null}
      pie={(
        <>
          {esEdicion && tipo === 'subfamilia' && (
            <Boton variante="suave" icono={Trash2} disabled={guardando} onClick={async () => { if (await onEliminar(editar)) onClose(); }} className="hover:bg-red-50 hover:text-red-700 sm:mr-auto">Eliminar</Boton>
          )}
          <Boton onClick={onClose} disabled={guardando}>Cancelar</Boton>
          <Boton type="submit" form={idForm} variante="primario" cargando={guardando}>{esEdicion ? 'Guardar' : `Crear ${tipo}`}</Boton>
        </>
      )}
    >
      <form id={idForm} onSubmit={guardar} noValidate className="space-y-4">
        {errorGeneral && <AvisoError>{errorGeneral}</AvisoError>}

        {!esEdicion && familias.length > 0 && (
          <Pestanas valor={tipo} onCambio={(t) => { setTipo(t); setErrores({}); }} etiqueta="Qué vas a crear"
            opciones={[{ valor: 'familia', nombre: 'Familia' }, { valor: 'subfamilia', nombre: 'Subfamilia' }]} />
        )}

        {tipo === 'subfamilia' && !esEdicion && (
          <Campo etiqueta="Familia a la que pertenece" error={errores.codfamilia_padre}>
            <select
              className={claseInput(errores.codfamilia_padre)}
              value={codPadre}
              onChange={(e) => { setCodPadre(e.target.value); setErrores((p) => ({ ...p, codfamilia_padre: undefined })); }}
            >
              <option value="">Elige una familia</option>
              {familias.map((f) => <option key={f.codfamilia} value={f.codfamilia}>{f.familia}</option>)}
            </select>
          </Campo>
        )}

        <Campo etiqueta="Nombre" error={errores[campoNombre]} ayuda={ayuda}>
          <input
            type="text"
            className={claseInput(errores[campoNombre])}
            value={nombre}
            maxLength={100}
            autoComplete="off"
            placeholder={tipo === 'familia' ? 'Ej. Abarrotes' : 'Ej. Aceites'}
            onChange={(e) => { setNombre(e.target.value); setErrores((p) => ({ ...p, [campoNombre]: undefined })); }}
            data-autofocus
          />
        </Campo>
      </form>
    </Modal>
  );
};
