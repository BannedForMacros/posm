// Crear/editar sucursal con los datos que exige la facturación electrónica.
import React, { useEffect, useMemo, useState } from 'react';
import { AvisoError, Boton, Campo, Modal, TextoError, claseInput as clase } from '@/Components/kit';
import { pedir } from '@/Pages/Caja/utils/caja';

const VACIO = { nombre: '', cod_establecimiento: '', direccion: '', ubigeo: '' };

/** Opciones [{codigo, nombre}] de un nivel del catálogo cuyo código empieza con `prefijo`. */
const opciones = (mapa = {}, prefijo = '', largo) =>
  Object.entries(mapa)
    .filter(([codigo]) => codigo.length === largo && codigo.startsWith(prefijo))
    .map(([codigo, nombre]) => ({ codigo, nombre }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
const soloDigitos = (v, max) => String(v ?? '').replace(/\D/g, '').slice(0, max);

/** Validación en el navegador (el servidor vuelve a validar). */
export const validarSucursal = (s, ubigeo) => {
  const e = {};
  if (s.nombre.trim().length < 2) e.nombre = 'Escribe el nombre de la sucursal.';
  if (!/^\d{4}$/.test(s.cod_establecimiento)) e.cod_establecimiento = 'Son 4 dígitos.';
  if (s.direccion.trim().length < 5) e.direccion = 'Escribe la dirección completa.';
  if (!ubigeo?.distritos?.[s.ubigeo]) e.ubigeo = 'Elige el departamento, la provincia y el distrito.';
  return e;
};

const SucursalModal = ({ isOpen, sucursal, ubigeo, onClose, onGuardado }) => {
  const editando = Boolean(sucursal);
  const [valores, setValores] = useState(VACIO);
  const [errores, setErrores] = useState({});
  const [guardando, setGuardando] = useState(false);
  const [errorGeneral, setErrorGeneral] = useState('');
  const [dep, setDep] = useState('');
  const [prov, setProv] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const inicial = editando ? Object.fromEntries(Object.keys(VACIO).map((k) => [k, sucursal[k] ?? ''])) : VACIO;
    // Un ubigeo antiguo que no existe en el catálogo se descarta para que se elija de la lista.
    if (inicial.ubigeo && !ubigeo?.distritos?.[inicial.ubigeo]) inicial.ubigeo = '';
    setValores(inicial);
    setDep(inicial.ubigeo.slice(0, 2));
    setProv(inicial.ubigeo.slice(0, 4));
    setErrores({});
    setErrorGeneral('');
  }, [isOpen, sucursal, editando]);

  const cambiar = (campo, valor) => {
    setValores((p) => ({ ...p, [campo]: valor }));
    setErrores((p) => (p[campo] ? { ...p, [campo]: undefined } : p));
  };

  const departamentos = useMemo(() => opciones(ubigeo?.departamentos, '', 2), [ubigeo]);
  const provincias = useMemo(() => (dep ? opciones(ubigeo?.provincias, dep, 4) : []), [ubigeo, dep]);
  const distritos = useMemo(() => (prov ? opciones(ubigeo?.distritos, prov, 6) : []), [ubigeo, prov]);

  const guardar = async (e) => {
    e?.preventDefault();
    if (guardando) return;
    const locales = validarSucursal(valores, ubigeo);
    if (Object.keys(locales).length) {
      setErrores(locales);
      return;
    }
    setGuardando(true);
    setErrorGeneral('');
    const r = await pedir(editando ? `/api/sucursales/${sucursal.id}` : '/api/sucursales', { metodo: editando ? 'PUT' : 'POST', cuerpo: valores });
    setGuardando(false);
    if (r.ok) onGuardado(r.data.message);
    else if (Object.keys(r.errores).length) setErrores(r.errores);
    else setErrorGeneral(r.mensaje);
  };

  return (
    <Modal abierto={isOpen} onCerrar={onClose} bloqueado={guardando} titulo={editando ? 'Editar sucursal' : 'Nueva sucursal'} pie={(
      <>
        <Boton onClick={onClose} disabled={guardando}>Cancelar</Boton>
        <Boton type="submit" form="form-sucursal" variante="primario" cargando={guardando}>{guardando ? 'Guardando' : editando ? 'Guardar cambios' : 'Crear sucursal'}</Boton>
      </>
    )}>
      <form id="form-sucursal" onSubmit={guardar} noValidate className="space-y-4">
        <AvisoError>{errorGeneral}</AvisoError>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_200px]">
          <Campo etiqueta="Nombre" error={errores.nombre}>
            <input autoFocus aria-invalid={Boolean(errores.nombre)} className={clase(errores.nombre)} value={valores.nombre} maxLength={100} placeholder="Ej. Tienda Centro"
              onChange={(e) => cambiar('nombre', e.target.value)} />
          </Campo>
          <Campo etiqueta="Código en SUNAT" error={errores.cod_establecimiento} ayuda="0000 es el domicilio fiscal">
            <input inputMode="numeric" aria-invalid={Boolean(errores.cod_establecimiento)} className={clase(errores.cod_establecimiento, 'tabular-nums')} value={valores.cod_establecimiento}
              placeholder="0000" onChange={(e) => cambiar('cod_establecimiento', soloDigitos(e.target.value, 4))} />
          </Campo>
        </div>

        <Campo etiqueta="Dirección" error={errores.direccion} ayuda="Como figura en SUNAT: sale impresa en los comprobantes.">
          <input aria-invalid={Boolean(errores.direccion)} className={clase(errores.direccion)} value={valores.direccion} maxLength={200} placeholder="Av. España 1234"
            onChange={(e) => cambiar('direccion', e.target.value)} />
        </Campo>

        <div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Campo etiqueta="Departamento">
              <select className={clase(errores.ubigeo && !dep, 'pr-9')} value={dep}
                onChange={(e) => { setDep(e.target.value); setProv(''); cambiar('ubigeo', ''); }}>
                <option value="">Elige</option>
                {departamentos.map((d) => <option key={d.codigo} value={d.codigo}>{d.nombre}</option>)}
              </select>
            </Campo>
            <Campo etiqueta="Provincia">
              <select className={clase(errores.ubigeo && dep && !prov, 'pr-9')} value={prov} disabled={!dep}
                onChange={(e) => { setProv(e.target.value); cambiar('ubigeo', ''); }}>
                <option value="">Elige</option>
                {provincias.map((p) => <option key={p.codigo} value={p.codigo}>{p.nombre}</option>)}
              </select>
            </Campo>
            <Campo etiqueta="Distrito">
              <select className={clase(errores.ubigeo && prov && !valores.ubigeo, 'pr-9')} value={valores.ubigeo} disabled={!prov}
                onChange={(e) => cambiar('ubigeo', e.target.value)}>
                <option value="">Elige</option>
                {distritos.map((d) => <option key={d.codigo} value={d.codigo}>{d.nombre}</option>)}
              </select>
            </Campo>
          </div>
          {errores.ubigeo ? <TextoError>{errores.ubigeo}</TextoError> : valores.ubigeo && <p className="mt-1.5 text-sm tabular-nums text-slate-600">Ubigeo {valores.ubigeo}</p>}
        </div>
      </form>
    </Modal>
  );
};

export default SucursalModal;
