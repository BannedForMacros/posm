// Crear/editar sucursal con los datos que exige la facturación electrónica.
import React, { useEffect, useMemo, useState } from 'react';
import Modal from '@/Components/ui/Modal';
import { Campo, PieFormulario } from '@/Pages/ArticuloManage/components/ArticuloForm';
import { erroresDeServidor } from '@/Pages/ArticuloManage/utils/articulo';

const input =
  'mt-1 block w-full h-10 rounded-lg border px-3 text-gray-900 placeholder:text-gray-400 transition-[border-color,box-shadow] duration-150 focus:outline-none focus:ring-2 disabled:bg-gray-100';
const clase = (err, extra = '') =>
  `${input} ${err ? 'border-red-500 focus:ring-red-500/30' : 'border-gray-300 focus:border-orange-500 focus:ring-orange-500/40'} ${extra}`;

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
  if (!/^\d{4}$/.test(s.cod_establecimiento)) e.cod_establecimiento = '4 dígitos (0000 = domicilio fiscal).';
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
    try {
      const r = await fetch(editando ? `/api/sucursales/${sucursal.id}` : '/api/sucursales', {
        method: editando ? 'PUT' : 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify(valores),
      });
      const data = await r.json().catch(() => ({}));
      if (r.ok) onGuardado(data.message);
      else if (r.status === 422) setErrores(erroresDeServidor(data));
      else setErrorGeneral(data.message || `Error ${r.status} al guardar.`);
    } catch {
      setErrorGeneral('No se pudo conectar con el servidor.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={guardando ? () => {} : onClose} title={editando ? 'Editar sucursal' : 'Nueva sucursal'}>
      <form onSubmit={guardar} noValidate className="space-y-4 p-1">
        {errorGeneral && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{errorGeneral}</div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_180px]">
          <Campo label="Nombre de la sucursal" requerido error={errores.nombre}>
            <input autoFocus className={clase(errores.nombre)} value={valores.nombre} maxLength={100} placeholder="Ej. Tienda Centro"
              onChange={(e) => cambiar('nombre', e.target.value)} />
          </Campo>
          <Campo label="Cód. establecimiento" requerido error={errores.cod_establecimiento} ayuda="SUNAT · 0000 = domicilio fiscal">
            <input inputMode="numeric" className={clase(errores.cod_establecimiento, 'font-mono tabular-nums')} value={valores.cod_establecimiento}
              placeholder="0000" onChange={(e) => cambiar('cod_establecimiento', soloDigitos(e.target.value, 4))} />
          </Campo>
        </div>

        <Campo label="Dirección" requerido error={errores.direccion} ayuda="Tal como figura en SUNAT: sale impresa en los comprobantes">
          <input className={clase(errores.direccion)} value={valores.direccion} maxLength={200} placeholder="Av. España 1234"
            onChange={(e) => cambiar('direccion', e.target.value)} />
        </Campo>

        <div className="rounded-xl border border-gray-200 bg-gray-50/60 p-4">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-sm font-semibold text-gray-800">Ubicación</p>
            <span className="text-xs text-gray-500">
              Ubigeo INEI: <span className="font-mono font-semibold tabular-nums text-gray-800">{valores.ubigeo || '——————'}</span>
            </span>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Campo label="Departamento" requerido>
              <select className={clase(errores.ubigeo && !dep, 'bg-white')} value={dep}
                onChange={(e) => { setDep(e.target.value); setProv(''); cambiar('ubigeo', ''); }}>
                <option value="">Elige…</option>
                {departamentos.map((d) => <option key={d.codigo} value={d.codigo}>{d.nombre}</option>)}
              </select>
            </Campo>
            <Campo label="Provincia" requerido>
              <select className={clase(errores.ubigeo && dep && !prov, 'bg-white')} value={prov} disabled={!dep}
                onChange={(e) => { setProv(e.target.value); cambiar('ubigeo', ''); }}>
                <option value="">{dep ? 'Elige…' : 'Elige el departamento'}</option>
                {provincias.map((p) => <option key={p.codigo} value={p.codigo}>{p.nombre}</option>)}
              </select>
            </Campo>
            <Campo label="Distrito" requerido>
              <select className={clase(errores.ubigeo && prov && !valores.ubigeo, 'bg-white')} value={valores.ubigeo} disabled={!prov}
                onChange={(e) => cambiar('ubigeo', e.target.value)}>
                <option value="">{prov ? 'Elige…' : 'Elige la provincia'}</option>
                {distritos.map((d) => <option key={d.codigo} value={d.codigo}>{d.nombre}</option>)}
              </select>
            </Campo>
          </div>
          {errores.ubigeo && <p className="mt-2 text-sm text-red-600" role="alert">{errores.ubigeo}</p>}
        </div>

        <PieFormulario onCancelar={onClose} onGuardar={guardar} guardando={guardando} textoGuardar={editando ? 'Guardar cambios' : 'Crear sucursal'} />
      </form>
    </Modal>
  );
};

export default SucursalModal;
