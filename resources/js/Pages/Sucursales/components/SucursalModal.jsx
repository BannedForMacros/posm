// Crear/editar sucursal con los datos que exige la facturación electrónica.
import React, { useEffect, useState } from 'react';
import Modal from '@/Components/ui/Modal';
import { Campo, PieFormulario } from '@/Pages/ArticuloManage/components/ArticuloForm';
import { erroresDeServidor } from '@/Pages/ArticuloManage/utils/articulo';

const input =
  'mt-1 block w-full h-10 rounded-lg border px-3 text-gray-900 placeholder:text-gray-400 transition-[border-color,box-shadow] duration-150 focus:outline-none focus:ring-2 disabled:bg-gray-100';
const clase = (err, extra = '') =>
  `${input} ${err ? 'border-red-500 focus:ring-red-500/30' : 'border-gray-300 focus:border-orange-500 focus:ring-orange-500/40'} ${extra}`;

const VACIO = { nombre: '', cod_establecimiento: '', direccion: '', ubigeo: '', provincia: '', distrito: '' };
const soloDigitos = (v, max) => String(v ?? '').replace(/\D/g, '').slice(0, max);

/** Validación en el navegador (el servidor vuelve a validar). */
export const validarSucursal = (s, departamentos) => {
  const e = {};
  if (s.nombre.trim().length < 2) e.nombre = 'Escribe el nombre de la sucursal.';
  if (!/^\d{4}$/.test(s.cod_establecimiento)) e.cod_establecimiento = '4 dígitos (0000 = domicilio fiscal).';
  if (s.direccion.trim().length < 5) e.direccion = 'Escribe la dirección completa.';
  if (!/^\d{6}$/.test(s.ubigeo)) e.ubigeo = '6 dígitos (ej. 130101).';
  else if (!departamentos.some((d) => d.codigo === s.ubigeo.slice(0, 2)) || s.ubigeo.slice(2, 4) === '00' || s.ubigeo.slice(4) === '00') {
    e.ubigeo = 'Ubigeo no válido.';
  }
  if (s.provincia.trim().length < 2) e.provincia = 'Ingresa la provincia.';
  if (s.distrito.trim().length < 2) e.distrito = 'Ingresa el distrito.';
  return e;
};

const SucursalModal = ({ isOpen, sucursal, departamentos, onClose, onGuardado }) => {
  const editando = Boolean(sucursal);
  const [valores, setValores] = useState(VACIO);
  const [errores, setErrores] = useState({});
  const [guardando, setGuardando] = useState(false);
  const [errorGeneral, setErrorGeneral] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setValores(editando ? Object.fromEntries(Object.keys(VACIO).map((k) => [k, sucursal[k] ?? ''])) : VACIO);
    setErrores({});
    setErrorGeneral('');
  }, [isOpen, sucursal, editando]);

  const cambiar = (campo, valor) => {
    setValores((p) => ({ ...p, [campo]: valor }));
    setErrores((p) => (p[campo] ? { ...p, [campo]: undefined } : p));
  };

  const departamento = departamentos.find((d) => d.codigo === valores.ubigeo.slice(0, 2));

  const guardar = async (e) => {
    e?.preventDefault();
    if (guardando) return;
    const locales = validarSucursal(valores, departamentos);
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
          <p className="mb-3 text-sm font-semibold text-gray-800">Ubicación (ubigeo INEI)</p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Campo label="Ubigeo" requerido error={errores.ubigeo} ayuda="Ej. 130101 = Trujillo · 150101 = Lima">
              <input inputMode="numeric" className={clase(errores.ubigeo, 'bg-white font-mono tabular-nums')} value={valores.ubigeo}
                placeholder="000000" onChange={(e) => cambiar('ubigeo', soloDigitos(e.target.value, 6))} />
            </Campo>
            <Campo label="Departamento" ayuda="Se completa con el ubigeo">
              <div className="mt-1 flex h-10 items-center rounded-lg border border-gray-200 bg-white px-3 text-gray-800">
                {departamento?.nombre ?? <span className="text-gray-400">—</span>}
              </div>
            </Campo>
            <Campo label="Provincia" requerido error={errores.provincia}>
              <input className={clase(errores.provincia, 'bg-white uppercase')} value={valores.provincia} maxLength={100}
                onChange={(e) => cambiar('provincia', e.target.value)} />
            </Campo>
            <Campo label="Distrito" requerido error={errores.distrito}>
              <input className={clase(errores.distrito, 'bg-white uppercase')} value={valores.distrito} maxLength={100}
                onChange={(e) => cambiar('distrito', e.target.value)} />
            </Campo>
          </div>
        </div>

        <PieFormulario onCancelar={onClose} onGuardar={guardar} guardando={guardando} textoGuardar={editando ? 'Guardar cambios' : 'Crear sucursal'} />
      </form>
    </Modal>
  );
};

export default SucursalModal;
