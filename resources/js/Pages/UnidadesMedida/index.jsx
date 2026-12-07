// Mantenedor de unidades de medida: las del sistema (solo lectura) + las propias de la empresa.
import React, { useEffect, useMemo, useState } from 'react';
import { usePage } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import DataTable from 'react-data-table-component';
import Swal from 'sweetalert2';
import Modal from '@/Components/ui/Modal';
import IconButton from '@/Components/ui/IconButton';
import { Edit, Lock, Plus, Ruler, Search, Trash2 } from 'lucide-react';
import { Campo, PieFormulario } from '@/Pages/ArticuloManage/components/ArticuloForm';
import { customStyles } from '@/Pages/ArticuloManage/styles/tableStyles';
import { toast } from '@/Pages/ArticuloManage/hooks/useArticulos';
import { cargarUnidades, erroresDeServidor } from '@/Pages/ArticuloManage/utils/articulo';

const input =
  'mt-1 block w-full h-10 rounded-lg border px-3 text-gray-900 placeholder:text-gray-400 transition-[border-color,box-shadow] duration-150 focus:outline-none focus:ring-2';
const clase = (err, extra = '') =>
  `${input} ${err ? 'border-red-500 focus:ring-red-500/30' : 'border-gray-300 focus:border-orange-500 focus:ring-orange-500/40'} ${extra}`;

const VACIO = { unidad: '', siglasunat: 'NIU', abreviatura: '', estado: true };

const pedir = async (url, method, cuerpo) => {
  try {
    const r = await fetch(url, {
      method,
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
    });
    const data = await r.json().catch(() => ({}));
    return { ok: r.ok, status: r.status, data };
  } catch {
    return { ok: false, status: 0, data: { message: 'No se pudo conectar con el servidor.' } };
  }
};

const UnidadModal = ({ isOpen, unidad, codigosSunat, onClose, onGuardado }) => {
  const editando = Boolean(unidad);
  const [valores, setValores] = useState(VACIO);
  const [errores, setErrores] = useState({});
  const [guardando, setGuardando] = useState(false);
  const [errorGeneral, setErrorGeneral] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setValores(editando
      ? { unidad: unidad.unidad ?? '', siglasunat: unidad.siglasunat ?? 'NIU', abreviatura: unidad.abreviatura ?? '', estado: unidad.estado }
      : VACIO);
    setErrores({});
    setErrorGeneral('');
  }, [isOpen, unidad, editando]);

  const cambiar = (campo, valor) => {
    setValores((p) => ({ ...p, [campo]: valor }));
    setErrores((p) => (p[campo] ? { ...p, [campo]: undefined } : p));
  };

  const guardar = async (e) => {
    e?.preventDefault();
    if (guardando) return;
    const locales = {};
    if (valores.unidad.trim().length < 2) locales.unidad = 'Escribe el nombre (mínimo 2 caracteres).';
    if (!valores.siglasunat) locales.siglasunat = 'Elige el código SUNAT.';
    if (Object.keys(locales).length) {
      setErrores(locales);
      return;
    }
    setGuardando(true);
    setErrorGeneral('');
    const res = await pedir(
      editando ? `/api/unidades-medida/${unidad.codunidad}` : '/api/unidades-medida',
      editando ? 'PUT' : 'POST',
      valores
    );
    setGuardando(false);
    if (res.ok) {
      onGuardado(res.data.message);
      return;
    }
    if (res.status === 422) setErrores(erroresDeServidor(res.data));
    else setErrorGeneral(res.data.message || `Error ${res.status}`);
  };

  return (
    <Modal isOpen={isOpen} onClose={guardando ? () => {} : onClose} title={editando ? 'Editar unidad de medida' : 'Nueva unidad de medida'}>
      <form onSubmit={guardar} noValidate className="space-y-4 p-1">
        {errorGeneral && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{errorGeneral}</div>
        )}
        <Campo label="Nombre" requerido error={errores.unidad} ayuda="Ej. saco 50 kg, six pack, metro lineal">
          <input
            autoFocus
            className={clase(errores.unidad)}
            value={valores.unidad}
            maxLength={100}
            onChange={(e) => cambiar('unidad', e.target.value)}
          />
        </Campo>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Campo label="Código SUNAT" requerido error={errores.siglasunat} ayuda="Catálogo N.° 03 (facturación electrónica)">
            <select className={clase(errores.siglasunat, 'bg-white')} value={valores.siglasunat} onChange={(e) => cambiar('siglasunat', e.target.value)}>
              {codigosSunat.map((c) => (
                <option key={c.codigo} value={c.codigo}>{c.codigo} — {c.descripcion}</option>
              ))}
            </select>
          </Campo>
          <Campo label="Abreviatura" error={errores.abreviatura} ayuda="Opcional · Para tickets (máx. 10)">
            <input
              className={clase(errores.abreviatura)}
              value={valores.abreviatura}
              maxLength={10}
              placeholder="Ej. Saco"
              onChange={(e) => cambiar('abreviatura', e.target.value)}
            />
          </Campo>
        </div>
        {editando && (
          <label className="flex items-center gap-3 rounded-lg border border-gray-200 px-3 py-2.5">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-gray-300 text-orange-600 focus:ring-orange-500"
              checked={Boolean(valores.estado)}
              onChange={(e) => cambiar('estado', e.target.checked)}
            />
            <span className="text-sm text-gray-700">
              Activa <span className="text-gray-500">· Las desactivadas no aparecen al crear artículos</span>
            </span>
          </label>
        )}
        <PieFormulario onCancelar={onClose} onGuardar={guardar} guardando={guardando} textoGuardar={editando ? 'Guardar cambios' : 'Crear unidad'} />
      </form>
    </Modal>
  );
};

const UnidadesMedida = () => {
  const { codigosSunat = [] } = usePage().props;
  const [unidades, setUnidades] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [formulario, setFormulario] = useState({ abierto: false, unidad: null });

  const cargar = async () => {
    setCargando(true);
    setError('');
    const res = await pedir('/api/unidades-medida?todas=1', 'GET');
    if (res.ok) setUnidades(Array.isArray(res.data) ? res.data : []);
    else setError(res.data.message || 'No se pudieron cargar las unidades.');
    setCargando(false);
  };

  useEffect(() => {
    cargar();
  }, []);

  const descripcionSunat = useMemo(() => Object.fromEntries(codigosSunat.map((c) => [c.codigo, c.descripcion])), [codigosSunat]);

  const filtradas = useMemo(() => {
    const f = busqueda.trim().toLowerCase();
    if (!f) return unidades;
    return unidades.filter((u) => [u.unidad, u.siglasunat, u.abreviatura].some((v) => String(v ?? '').toLowerCase().includes(f)));
  }, [unidades, busqueda]);

  const refrescarTodo = async (mensaje) => {
    setFormulario({ abierto: false, unidad: null });
    await cargar();
    cargarUnidades(true).catch(() => {}); // refresca la lista que usa "Nuevo artículo"
    if (mensaje) toast(mensaje);
  };

  const eliminar = async (u) => {
    const ok = await Swal.fire({
      title: `¿Eliminar “${u.unidad}”?`,
      text: 'Esta acción no se puede deshacer.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#dc2626',
    });
    if (!ok.isConfirmed) return;
    const res = await pedir(`/api/unidades-medida/${u.codunidad}`, 'DELETE');
    if (res.ok) refrescarTodo(res.data.message);
    else Swal.fire('No se pudo eliminar', res.data.message || `Error ${res.status}`, 'error');
  };

  const columns = [
    {
      name: 'Unidad',
      selector: (r) => r.unidad,
      sortable: true,
      grow: 2,
      cell: (r) => <span className="font-medium capitalize text-gray-900">{r.unidad}</span>,
    },
    {
      name: 'Código SUNAT',
      selector: (r) => r.siglasunat,
      sortable: true,
      grow: 2,
      cell: (r) => (
        <span>
          <span className="font-mono font-semibold">{r.siglasunat}</span>
          {descripcionSunat[r.siglasunat] && <span className="text-gray-500"> · {descripcionSunat[r.siglasunat]}</span>}
        </span>
      ),
    },
    { name: 'Abreviatura', selector: (r) => r.abreviatura ?? '', sortable: true, width: '130px' },
    {
      name: 'Tipo',
      selector: (r) => (r.propia ? 'Propia' : 'Sistema'),
      sortable: true,
      width: '120px',
      cell: (r) => (
        <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${r.propia ? 'bg-orange-50 text-orange-700' : 'bg-gray-100 text-gray-600'}`}>
          {!r.propia && <Lock className="h-3 w-3" />}
          {r.propia ? 'Propia' : 'Sistema'}
        </span>
      ),
    },
    { name: 'Artículos', selector: (r) => r.articulos, sortable: true, right: true, width: '110px', cell: (r) => <span className="tabular-nums">{r.articulos}</span> },
    {
      name: 'Estado',
      width: '110px',
      cell: (r) => (
        <span className={`inline-flex items-center gap-1.5 text-sm ${r.estado ? 'text-green-700' : 'text-gray-400'}`}>
          <span className={`h-2 w-2 rounded-full ${r.estado ? 'bg-green-500' : 'bg-gray-300'}`} />
          {r.estado ? 'Activa' : 'Inactiva'}
        </span>
      ),
    },
    {
      name: 'Acciones',
      width: '120px',
      cell: (r) => (r.propia ? (
        <div className="flex gap-2">
          <IconButton icon={Edit} label="Editar" variant="warning" size="sm" onClick={() => setFormulario({ abierto: true, unidad: r })} />
          <IconButton icon={Trash2} label="Eliminar" variant="danger" size="sm" onClick={() => eliminar(r)} />
        </div>
      ) : (
        <span className="text-xs text-gray-400" title="Las unidades del sistema son comunes a todas las empresas">Solo lectura</span>
      )),
    },
  ];

  return (
    <MainLayout>
      <div className="w-full rounded-xl bg-white p-6 shadow-sm">
        <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-800">Unidades de medida</h1>
            <p className="text-sm text-gray-500 tabular-nums">
              {cargando ? 'Cargando…' : `${unidades.filter((u) => !u.propia).length} del sistema · ${unidades.filter((u) => u.propia).length} propias`}
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type="search"
                className="h-10 w-full rounded-lg border border-gray-300 pl-9 pr-3 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/40 sm:w-72"
                placeholder="Buscar por nombre o código"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
              />
            </div>
            <IconButton icon={Plus} label="Nueva unidad" variant="primary" size="md" onClick={() => setFormulario({ abierto: true, unidad: null })} />
          </div>
        </div>

        {error && (
          <div className="mb-4 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <span>{error}</span>
            <button type="button" className="font-semibold underline" onClick={cargar}>Reintentar</button>
          </div>
        )}

        <DataTable
          columns={columns}
          data={filtradas}
          customStyles={customStyles}
          progressPending={cargando}
          progressComponent={
            <div className="w-full space-y-2 p-4">
              {Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-10 animate-pulse rounded bg-gray-100" />)}
            </div>
          }
          noDataComponent={
            <div className="flex flex-col items-center gap-2 py-12 text-gray-500">
              <Ruler className="h-10 w-10 text-gray-300" />
              {busqueda ? `Ninguna unidad coincide con “${busqueda}”.` : 'No hay unidades registradas.'}
            </div>
          }
          pagination
          paginationPerPage={25}
          fixedHeader
          fixedHeaderScrollHeight="65vh"
          highlightOnHover
        />

        <UnidadModal
          isOpen={formulario.abierto}
          unidad={formulario.unidad}
          codigosSunat={codigosSunat}
          onClose={() => setFormulario({ abierto: false, unidad: null })}
          onGuardado={refrescarTodo}
        />
      </div>
    </MainLayout>
  );
};

export default UnidadesMedida;
