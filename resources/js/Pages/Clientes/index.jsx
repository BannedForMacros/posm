// Mantenedor de clientes de la empresa activa.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Head, Link, usePage } from '@inertiajs/react';
import DataTable from 'react-data-table-component';
import Swal from 'sweetalert2';
import { ChevronDown, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import MainLayout from '@/Layouts/MainLayout';
import { cn } from '@/lib/utils';
import { toast } from '@/Pages/ArticuloManage/hooks/useArticulos';
import { AvisoError, Boton, BotonIcono, claseInput } from '@/Pages/Caja/components/comunes';
import { pedir } from '@/Pages/Caja/utils/caja';
import { contienePalabras, estilosTabla } from '@/Pages/Caja/utils/tabla';
import { formatoSoles } from '@/Pages/Ventas/utils/venta';
import ClienteModal from './components/ClienteModal';

const POR_PAGINA = 25;
const formatoFecha = (iso) => (iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '—');

const Deuda = ({ cliente: c }) => {
  const pasado = c.deuda > (c.limite_credito ?? 0);
  return (
    <Link href="/cuentas-cobrar" title={pasado ? 'Pasó su límite. Ver en Cuentas por cobrar' : 'Ver en Cuentas por cobrar'}
      className={cn('inline-flex min-h-[44px] items-center whitespace-nowrap font-semibold tabular-nums underline', pasado ? 'text-red-700' : 'text-marca-700')}>
      {formatoSoles(c.deuda)}
    </Link>
  );
};

const ClientesIndex = () => {
  const administra = ['admin', 'superadmin'].includes(usePage().props.empresaActual?.rol);
  const [clientes, setClientes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [tipo, setTipo] = useState('');
  const [visibles, setVisibles] = useState(POR_PAGINA);
  const [formulario, setFormulario] = useState({ abierto: false, cliente: null });

  const cargar = useCallback(async () => {
    const r = await pedir('/api/clientes');
    setError(r.ok ? '' : r.mensaje);
    if (r.ok) setClientes(r.data);
    setCargando(false);
  }, []);
  useEffect(() => { cargar(); }, [cargar]);

  const filtrados = useMemo(() => clientes.filter((c) => (!tipo || (tipo === 'deuda' ? c.deuda > 0 : c.tipo_documento === tipo))
    && contienePalabras([c.numero_documento, c.razon_social, c.correo, c.telefono].join(' '), busqueda)), [clientes, busqueda, tipo]);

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
    const r = await pedir(`/api/clientes/${c.id}`, { metodo: 'DELETE' });
    if (r.ok) {
      await cargar();
      toast(r.data.message);
    } else Swal.fire('No se pudo eliminar', r.mensaje, 'error');
  };

  const editar = (c) => setFormulario({ abierto: true, cliente: c });

  const columnas = [
    {
      name: 'Cliente', selector: (r) => r.razon_social, sortable: true, grow: 3, minWidth: '230px',
      cell: (r) => <div className="min-w-0 py-2"><p className="break-words font-medium">{r.razon_social}</p><p className="tabular-nums text-slate-600">{r.tipo_documento} {r.numero_documento}</p></div>,
    },
    { name: 'Contacto', grow: 1.5, minWidth: '150px', cell: (r) => <div className="min-w-0 py-2"><p>{r.telefono || '—'}</p>{r.correo && <p className="break-all text-slate-600">{r.correo}</p>}</div> },
    {
      name: 'Límite de crédito', selector: (r) => r.limite_credito ?? -1, sortable: true, right: true, width: '160px',
      cell: (r) => (r.limite_credito > 0 ? <span className="whitespace-nowrap tabular-nums">{formatoSoles(r.limite_credito)}</span> : <span className="text-slate-600">Sin crédito</span>),
    },
    { name: 'Debe', selector: (r) => r.deuda, sortable: true, right: true, width: '125px', cell: (r) => (r.deuda > 0 ? <Deuda cliente={r} /> : <span className="text-slate-600">—</span>) },
    {
      name: 'Compras', selector: (r) => r.compras, sortable: true, right: true, width: '135px',
      cell: (r) => <div className="py-2 text-right tabular-nums"><p>{r.compras}</p>{r.ultima_compra && <p className="whitespace-nowrap text-slate-600" title="Última compra">{formatoFecha(r.ultima_compra)}</p>}</div>,
    },
    {
      name: '', width: '112px', right: true,
      cell: (r) => (
        <div className="flex">
          <BotonIcono icono={Pencil} etiqueta={`Editar ${r.razon_social}`} onClick={() => editar(r)} />
          <BotonIcono icono={Trash2} etiqueta={`Eliminar ${r.razon_social}`} onClick={() => eliminar(r)} />
        </div>
      ),
    },
  ];

  const esqueleto = (
    <div className="w-full space-y-2 py-3 motion-safe:animate-pulse" role="status" aria-label="Cargando clientes">
      {Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-12 rounded-lg bg-slate-100" />)}
    </div>
  );
  const vacio = (
    <p className="w-full py-10 text-center text-base text-slate-600">
      {busqueda || tipo ? 'Ningún cliente coincide con el filtro.' : 'Aún no hay clientes. Se registran solos al vender con DNI o RUC, o puedes agregarlos aquí.'}
    </p>
  );

  return (
    <MainLayout>
      <Head title="Clientes" />
      <div className="w-full space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-950">Clientes</h1>
            <p className="mt-0.5 text-base tabular-nums text-slate-600">{cargando ? 'Cargando…' : `${clientes.length} ${clientes.length === 1 ? 'cliente registrado' : 'clientes registrados'}`}</p>
          </div>
          <Boton variante="primario" icono={Plus} onClick={() => setFormulario({ abierto: true, cliente: null })}>Registrar cliente</Boton>
        </div>

        <AvisoError onReintentar={cargar}>{error}</AvisoError>

        <section className="rounded-xl bg-white p-4 shadow-sm sm:p-6">
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:justify-between">
            <div className="relative sm:w-96">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-500" aria-hidden="true" />
              <input type="search" value={busqueda} aria-label="Buscar cliente" placeholder="Documento, nombre, correo o teléfono" className={claseInput(false, 'mt-0 pl-10')}
                onChange={(e) => { setBusqueda(e.target.value); setVisibles(POR_PAGINA); }} />
            </div>
            <select value={tipo} aria-label="Filtrar clientes" className={claseInput(false, 'mt-0 pr-9 sm:w-48')} onChange={(e) => { setTipo(e.target.value); setVisibles(POR_PAGINA); }}>
              <option value="">Todos</option>
              <option value="deuda">Con deuda</option>
              <option value="DNI">Con DNI</option>
              <option value="RUC">Con RUC</option>
            </select>
          </div>

          <div className="hidden xl:block">
            <DataTable
              columns={columnas}
              data={filtrados}
              customStyles={estilosTabla}
              progressPending={cargando}
              progressComponent={esqueleto}
              noDataComponent={vacio}
              pagination
              paginationPerPage={POR_PAGINA}
              paginationRowsPerPageOptions={[25, 50, 100]}
              paginationComponentOptions={{ rowsPerPageText: 'Filas por página', rangeSeparatorText: 'de' }}
              fixedHeader
              fixedHeaderScrollHeight="65vh"
              highlightOnHover
            />
          </div>

          <div className="xl:hidden">
            {cargando ? esqueleto : filtrados.length === 0 ? vacio : (
              <ul className="divide-y divide-slate-200 border-t border-slate-200">
                {filtrados.slice(0, visibles).map((c) => (
                  <li key={c.id} className="py-4 text-[15px]">
                    <p className="break-words text-base font-semibold text-slate-950">{c.razon_social}</p>
                    <p className="tabular-nums text-slate-600">{c.tipo_documento} {c.numero_documento}{c.telefono && `, tel. ${c.telefono}`}</p>
                    <p className="text-slate-600">{c.limite_credito > 0 ? `Crédito hasta ${formatoSoles(c.limite_credito)}` : 'Sin crédito'}. {c.compras} {c.compras === 1 ? 'compra' : 'compras'}</p>
                    {c.deuda > 0 && <p className="text-slate-950">Debe <Deuda cliente={c} /></p>}
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Boton icono={Pencil} onClick={() => editar(c)}>Editar</Boton>
                      <Boton variante="suave" icono={Trash2} onClick={() => eliminar(c)}>Eliminar</Boton>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {!cargando && filtrados.length > visibles && <Boton icono={ChevronDown} className="mt-3 w-full" onClick={() => setVisibles((n) => n + POR_PAGINA)}>Ver más clientes</Boton>}
          </div>
        </section>
      </div>

      <ClienteModal
        isOpen={formulario.abierto}
        cliente={formulario.cliente}
        puedeFiar={administra}
        onClose={() => setFormulario({ abierto: false, cliente: null })}
        onGuardado={alGuardar}
      />
    </MainLayout>
  );
};

export default ClientesIndex;
