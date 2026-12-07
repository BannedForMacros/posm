// Mantenedor de clientes de la empresa activa.
import React, { useEffect, useMemo, useState } from 'react';
import MainLayout from '@/Layouts/MainLayout';
import DataTable from 'react-data-table-component';
import Swal from 'sweetalert2';
import IconButton from '@/Components/ui/IconButton';
import { Edit, Plus, Search, Trash2, UserRound } from 'lucide-react';
import { customStyles } from '@/Pages/ArticuloManage/styles/tableStyles';
import { toast } from '@/Pages/ArticuloManage/hooks/useArticulos';
import ClienteModal from './components/ClienteModal';

const formatoFecha = (iso) => (iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '—');

const ClientesIndex = () => {
  const [clientes, setClientes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [tipo, setTipo] = useState('');
  const [formulario, setFormulario] = useState({ abierto: false, cliente: null });

  const cargar = async () => {
    setCargando(true);
    setError('');
    try {
      const r = await fetch('/api/clientes', { headers: { Accept: 'application/json' } });
      if (!r.ok) throw new Error();
      setClientes(await r.json());
    } catch {
      setError('No se pudieron cargar los clientes.');
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargar();
  }, []);

  const filtrados = useMemo(() => {
    const f = busqueda.trim().toLowerCase();
    return clientes.filter((c) => (!tipo || c.tipo_documento === tipo)
      && (!f || [c.numero_documento, c.razon_social, c.correo, c.telefono].some((v) => String(v ?? '').toLowerCase().includes(f))));
  }, [clientes, busqueda, tipo]);

  const alGuardar = async (_, mensaje) => {
    setFormulario({ abierto: false, cliente: null });
    await cargar();
    toast(mensaje || 'Guardado');
  };

  const eliminar = async (c) => {
    const ok = await Swal.fire({
      title: `¿Eliminar a ${c.razon_social}?`,
      text: 'Esta acción no se puede deshacer.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#dc2626',
    });
    if (!ok.isConfirmed) return;
    try {
      const r = await fetch(`/api/clientes/${c.id}`, { method: 'DELETE', headers: { Accept: 'application/json' } });
      const data = await r.json().catch(() => ({}));
      if (r.ok) {
        await cargar();
        toast(data.message);
      } else {
        Swal.fire('No se pudo eliminar', data.message || `Error ${r.status}`, 'error');
      }
    } catch {
      Swal.fire('Error', 'No se pudo conectar con el servidor.', 'error');
    }
  };

  const columns = [
    {
      name: 'Documento',
      selector: (r) => r.numero_documento,
      sortable: true,
      width: '160px',
      cell: (r) => (
        <div>
          <span className={`mr-2 rounded px-1.5 py-0.5 text-[11px] font-semibold ${r.tipo_documento === 'RUC' ? 'bg-blue-50 text-blue-700' : 'bg-gray-100 text-gray-600'}`}>
            {r.tipo_documento}
          </span>
          <span className="font-mono tabular-nums">{r.numero_documento}</span>
        </div>
      ),
    },
    { name: 'Nombre / Razón social', selector: (r) => r.razon_social, sortable: true, grow: 2.5, wrap: true },
    {
      name: 'Contacto',
      grow: 1.5,
      cell: (r) => (
        <div className="py-1 text-sm leading-tight">
          <div className="text-gray-800">{r.telefono || <span className="text-gray-400">—</span>}</div>
          {r.correo && <div className="text-xs text-gray-500">{r.correo}</div>}
        </div>
      ),
    },
    { name: 'Dirección', selector: (r) => r.direccion ?? '', grow: 2, wrap: true },
    { name: 'Compras', selector: (r) => r.compras, sortable: true, right: true, width: '100px', cell: (r) => <span className="tabular-nums">{r.compras}</span> },
    { name: 'Última', selector: (r) => r.ultima_compra ?? '', sortable: true, width: '110px', cell: (r) => <span className="tabular-nums">{formatoFecha(r.ultima_compra)}</span> },
    {
      name: 'Acciones',
      width: '110px',
      cell: (r) => (
        <div className="flex gap-2">
          <IconButton icon={Edit} label="Editar" variant="warning" size="sm" onClick={() => setFormulario({ abierto: true, cliente: r })} />
          <IconButton icon={Trash2} label="Eliminar" variant="danger" size="sm" onClick={() => eliminar(r)} />
        </div>
      ),
    },
  ];

  return (
    <MainLayout>
      <div className="w-full rounded-xl bg-white p-6 shadow-sm">
        <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-800">Clientes</h1>
            <p className="text-sm text-gray-500 tabular-nums">
              {cargando ? 'Cargando…' : `${clientes.length} cliente(s) · ${clientes.filter((c) => c.tipo_documento === 'RUC').length} con RUC`}
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="inline-flex rounded-lg bg-gray-100 p-1">
              {[['', 'Todos'], ['DNI', 'DNI'], ['RUC', 'RUC']].map(([valor, texto]) => (
                <button key={valor} type="button" onClick={() => setTipo(valor)}
                  className={`h-8 rounded-md px-3 text-sm font-medium transition-colors duration-150 ${tipo === valor ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'}`}>
                  {texto}
                </button>
              ))}
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type="search"
                className="h-10 w-full rounded-lg border border-gray-300 pl-9 pr-3 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/40 sm:w-72"
                placeholder="Buscar por documento, nombre o teléfono"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
              />
            </div>
            <IconButton icon={Plus} label="Registrar cliente" variant="primary" size="md" onClick={() => setFormulario({ abierto: true, cliente: null })} />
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
          data={filtrados}
          customStyles={customStyles}
          progressPending={cargando}
          progressComponent={
            <div className="w-full space-y-2 p-4">
              {Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-12 animate-pulse rounded bg-gray-100" />)}
            </div>
          }
          noDataComponent={
            <div className="flex flex-col items-center gap-3 py-12 text-center text-gray-500">
              <UserRound className="h-10 w-10 text-gray-300" />
              {busqueda || tipo ? 'Ningún cliente coincide con el filtro.' : 'Aún no hay clientes. Se registran solos al vender con DNI/RUC, o aquí.'}
            </div>
          }
          pagination
          paginationPerPage={25}
          paginationRowsPerPageOptions={[25, 50, 100]}
          fixedHeader
          fixedHeaderScrollHeight="65vh"
          highlightOnHover
        />

        <ClienteModal
          isOpen={formulario.abierto}
          cliente={formulario.cliente}
          onClose={() => setFormulario({ abierto: false, cliente: null })}
          onGuardado={alGuardar}
        />
      </div>
    </MainLayout>
  );
};

export default ClientesIndex;
