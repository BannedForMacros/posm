// Sucursales (establecimientos) de la empresa activa.
import React, { useEffect, useMemo, useState } from 'react';
import { usePage } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import DataTable from 'react-data-table-component';
import Swal from 'sweetalert2';
import IconButton from '@/Components/ui/IconButton';
import { AlertTriangle, Building2, Edit, Plus, Search, Trash2 } from 'lucide-react';
import { customStyles } from '@/Pages/ArticuloManage/styles/tableStyles';
import { toast } from '@/Pages/ArticuloManage/hooks/useArticulos';
import SucursalModal from './components/SucursalModal';

/** Le faltan datos para la facturación electrónica. */
const incompleta = (s) => !s.cod_establecimiento || !s.ubigeo || !s.distrito;

const SucursalesIndex = () => {
  const { departamentos = [] } = usePage().props;
  const [sucursales, setSucursales] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [formulario, setFormulario] = useState({ abierto: false, sucursal: null });

  const cargar = async () => {
    setCargando(true);
    setError('');
    try {
      const r = await fetch('/api/sucursales', { headers: { Accept: 'application/json' } });
      if (!r.ok) throw new Error();
      const data = await r.json();
      setSucursales(Array.isArray(data) ? data : []);
    } catch {
      setError('No se pudieron cargar las sucursales.');
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargar();
  }, []);

  const filtradas = useMemo(() => {
    const f = busqueda.trim().toLowerCase();
    if (!f) return sucursales;
    return sucursales.filter((s) =>
      [s.nombre, s.direccion, s.cod_establecimiento, s.ubigeo, s.distrito, s.provincia, s.departamento]
        .some((v) => String(v ?? '').toLowerCase().includes(f)));
  }, [sucursales, busqueda]);

  const pendientes = sucursales.filter(incompleta).length;

  const alGuardar = async (mensaje) => {
    setFormulario({ abierto: false, sucursal: null });
    await cargar();
    toast(mensaje || 'Guardado');
  };

  const eliminar = async (s) => {
    const ok = await Swal.fire({
      title: `¿Eliminar “${s.nombre}”?`,
      text: 'La sucursal dejará de aparecer en el sistema.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#dc2626',
    });
    if (!ok.isConfirmed) return;
    try {
      const r = await fetch(`/api/sucursales/${s.id}`, { method: 'DELETE', headers: { Accept: 'application/json' } });
      const data = await r.json().catch(() => ({}));
      if (r.ok) alGuardar(data.message);
      else Swal.fire('No se pudo eliminar', data.message || `Error ${r.status}`, 'error');
    } catch {
      Swal.fire('Error', 'No se pudo conectar con el servidor.', 'error');
    }
  };

  const columns = [
    {
      name: 'Cód.',
      selector: (r) => r.cod_establecimiento ?? '',
      sortable: true,
      width: '90px',
      cell: (r) => (r.cod_establecimiento
        ? <span className="font-mono tabular-nums">{r.cod_establecimiento}</span>
        : <span className="text-xs text-amber-600">Falta</span>),
    },
    {
      name: 'Sucursal',
      selector: (r) => r.nombre,
      sortable: true,
      grow: 1.5,
      cell: (r) => (
        <div className="flex items-center gap-2">
          <span className="font-medium text-gray-900">{r.nombre}</span>
          {incompleta(r) && (
            <span title="Faltan datos para la facturación electrónica"><AlertTriangle className="h-4 w-4 text-amber-500" /></span>
          )}
        </div>
      ),
    },
    { name: 'Dirección', selector: (r) => r.direccion ?? '', sortable: true, grow: 2.5, wrap: true },
    {
      name: 'Ubicación',
      selector: (r) => r.distrito ?? '',
      sortable: true,
      grow: 2,
      cell: (r) => (r.ubigeo ? (
        <div className="py-1 text-sm leading-tight">
          <div className="text-gray-900">{[r.distrito, r.provincia, r.departamento].filter(Boolean).join(' · ')}</div>
          <div className="font-mono text-xs text-gray-500">{r.ubigeo}</div>
        </div>
      ) : <span className="text-xs text-amber-600">Sin ubigeo</span>),
    },
    {
      name: 'Acciones',
      width: '120px',
      cell: (r) => (
        <div className="flex gap-2">
          <IconButton icon={Edit} label="Editar" variant="warning" size="sm" onClick={() => setFormulario({ abierto: true, sucursal: r })} />
          <IconButton icon={Trash2} label="Eliminar" variant="danger" size="sm" onClick={() => eliminar(r)} />
        </div>
      ),
    },
  ];

  return (
    <MainLayout>
      <div className="w-full rounded-xl bg-white p-6 shadow-sm">
        <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-800">Sucursales</h1>
            <p className="text-sm text-gray-500 tabular-nums">{cargando ? 'Cargando…' : `${sucursales.length} sucursal(es) activas`}</p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type="search"
                className="h-10 w-full rounded-lg border border-gray-300 pl-9 pr-3 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/40 sm:w-72"
                placeholder="Buscar por nombre, dirección o ubigeo"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
              />
            </div>
            <IconButton icon={Plus} label="Nueva sucursal" variant="primary" size="md" onClick={() => setFormulario({ abierto: true, sucursal: null })} />
          </div>
        </div>

        {!cargando && pendientes > 0 && (
          <div className="mb-4 flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              {pendientes === 1 ? '1 sucursal no tiene' : `${pendientes} sucursales no tienen`} código de establecimiento o ubigeo.
              Complétalos con <strong>Editar</strong>: la facturación electrónica los necesita.
            </span>
          </div>
        )}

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
              {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-12 animate-pulse rounded bg-gray-100" />)}
            </div>
          }
          noDataComponent={
            <div className="flex flex-col items-center gap-3 py-12 text-center text-gray-500">
              <Building2 className="h-10 w-10 text-gray-300" />
              {busqueda ? `Ninguna sucursal coincide con “${busqueda}”.` : 'Aún no hay sucursales.'}
            </div>
          }
          highlightOnHover
        />

        <SucursalModal
          isOpen={formulario.abierto}
          sucursal={formulario.sucursal}
          departamentos={departamentos}
          onClose={() => setFormulario({ abierto: false, sucursal: null })}
          onGuardado={alGuardar}
        />
      </div>
    </MainLayout>
  );
};

export default SucursalesIndex;
