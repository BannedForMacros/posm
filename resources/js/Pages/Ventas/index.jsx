// resources/js/Pages/Ventas/index.jsx
import React, { useMemo, useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import DataTable from 'react-data-table-component';
import { ChevronDown, Eye, Plus, Printer, Search } from 'lucide-react';
import MainLayout from '@/Layouts/MainLayout';
import { toast } from '@/Pages/ArticuloManage/hooks/useArticulos';
import { AvisoError, Boton, BotonIcono, claseBoton, claseInput } from '@/Pages/Caja/components/comunes';
import { contienePalabras, estilosTabla } from '@/Pages/Caja/utils/tabla';
import { EstadoVenta, TotalVenta } from './components/EstadoVenta';
import ViewModal from './components/ViewModal';
import { useVentas } from './hooks/useVentas';
import { emision, formatoFecha } from './utils/fecha';
import { imprimirVenta } from './utils/ticket';
import { ANULADA, DEVUELTA, VIGENTE, claveVenta, comprobante, estadoVenta } from './utils/ventas';

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Setiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const POR_PAGINA = 25;
const FILTROS = { texto: '', estado: '', mes: '', anio: '' };

// data-tag deja que el clic sobre el texto también abra el detalle de la fila.
const T = ({ children, className = '' }) => <span data-tag="allowRowEvents" className={className}>{children}</span>;
const cliente = (v) => v.RAZONSOCIALCLI || 'Clientes varios';
const imprimir = (v) => imprimirVenta(v, { copia: true, alFallar: () => toast('No se pudo preparar la impresión', 'error') });

const VentasIndex = () => {
  const { ventas, loading, error, loadVentas } = useVentas();
  const [filtros, setFiltros] = useState(FILTROS);
  const [visibles, setVisibles] = useState(POR_PAGINA);
  const [reinicio, setReinicio] = useState(false);
  const [abierta, setAbierta] = useState(null);

  const filtrar = (campo) => (e) => {
    setFiltros((f) => ({ ...f, [campo]: e.target.value }));
    setVisibles(POR_PAGINA);
    setReinicio((r) => !r);
  };

  const anios = useMemo(() => [...new Set(ventas.map((v) => String(v.FEMI_VENTA ?? '').slice(0, 4)).filter((a) => /^\d{4}$/.test(a)))].sort().reverse(), [ventas]);
  const filtradas = useMemo(() => ventas.filter((v) => {
    // Se compara el texto 'AAAA-MM-DD': con new Date() el día 1 caía en el mes anterior.
    const [anio, mes] = String(v.FEMI_VENTA ?? '').split('-');
    return (!filtros.anio || anio === filtros.anio) && (!filtros.mes || Number(mes) === Number(filtros.mes))
      && (!filtros.estado || estadoVenta(v) === filtros.estado)
      && contienePalabras(`${comprobante(v)} ${cliente(v)} ${v.NUMERODOCUMENTOCLI ?? ''}`, filtros.texto);
  }), [ventas, filtros]);

  const columnas = [
    {
      name: 'Fecha', selector: (v) => `${v.FEMI_VENTA ?? ''} ${v.HORAEMISION ?? ''}`, sortable: true, width: '150px',
      cell: (v) => <T className="tabular-nums">{formatoFecha(v.FEMI_VENTA)} <span className="pointer-events-none text-slate-600">{String(v.HORAEMISION ?? '').slice(0, 5)}</span></T>,
    },
    { name: 'Comprobante', selector: comprobante, sortable: true, minWidth: '190px', cell: (v) => <T className="tabular-nums">{comprobante(v)}</T> },
    { name: 'Cliente', selector: cliente, sortable: true, grow: 2, minWidth: '180px', cell: (v) => <T className="break-words py-2">{cliente(v)}</T> },
    { name: 'Estado', selector: estadoVenta, sortable: true, width: '185px', cell: (v) => <EstadoVenta venta={v} /> },
    { name: 'Total', selector: (v) => Number(v.TOTAL_VENTA) || 0, sortable: true, right: true, width: '145px', cell: (v) => <TotalVenta venta={v} className="font-medium" /> },
    {
      name: '', width: '120px', right: true,
      cell: (v) => (
        <div className="flex">
          <BotonIcono icono={Eye} etiqueta={`Ver ${comprobante(v)}`} onClick={() => setAbierta(v)} />
          <BotonIcono icono={Printer} etiqueta={`Reimprimir ${comprobante(v)}`} onClick={() => imprimir(v)} />
        </div>
      ),
    },
  ];

  const esqueleto = (
    <div className="w-full space-y-2 py-3 motion-safe:animate-pulse" role="status" aria-label="Cargando ventas">
      {Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-12 rounded-lg bg-slate-100" />)}
    </div>
  );
  const vacio = ventas.length ? (
    <div className="w-full py-12 text-center">
      <p className="text-base text-slate-600">Ninguna venta coincide con tu búsqueda.</p>
      <Boton className="mt-3" onClick={() => setFiltros(FILTROS)}>Ver todas</Boton>
    </div>
  ) : (
    <div className="w-full py-12 text-center">
      <p className="text-lg font-semibold text-slate-950">Aún no hay ventas</p>
      <p className="mt-1 text-base text-slate-600">Las que cobres en el punto de venta aparecerán aquí.</p>
    </div>
  );
  const claseFiltro = claseInput(false, 'mt-0 pr-9');

  return (
    <MainLayout>
      <Head title="Ventas" />
      <div className="w-full space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-slate-950">Ventas</h1>
          <Link href="/pos" className={claseBoton('primario')}><Plus className="h-[18px] w-[18px]" aria-hidden="true" /> Nueva venta</Link>
        </div>

        <AvisoError onReintentar={loadVentas}>{error}</AvisoError>

        {!(error && ventas.length === 0) && (
          <section className="rounded-xl bg-white p-4 shadow-sm sm:p-6">
            <div className="mb-4 grid grid-cols-2 gap-2 lg:grid-cols-[minmax(0,1fr)_190px_170px_130px]">
              <div className="relative col-span-2 lg:col-span-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-500" aria-hidden="true" />
                <input type="search" value={filtros.texto} aria-label="Buscar venta" placeholder="Número, cliente o documento" className={claseInput(false, 'mt-0 pl-10')} onChange={filtrar('texto')} />
              </div>
              <select value={filtros.estado} aria-label="Filtrar por estado" className={`${claseFiltro} col-span-2 sm:col-span-1`} onChange={filtrar('estado')}>
                <option value="">Todos los estados</option>
                <option value={VIGENTE}>Sin cambios</option>
                <option value={DEVUELTA}>Con devolución</option>
                <option value={ANULADA}>Anuladas</option>
              </select>
              <select value={filtros.mes} aria-label="Filtrar por mes" className={claseFiltro} onChange={filtrar('mes')}>
                <option value="">Todo mes</option>
                {MESES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
              </select>
              <select value={filtros.anio} aria-label="Filtrar por año" className={claseFiltro} onChange={filtrar('anio')}>
                <option value="">Todo año</option>
                {anios.map((a) => <option key={a} value={a}>{a}</option>)}
              </select>
            </div>

            <div className="hidden md:block">
              <DataTable
                columns={columnas}
                data={filtradas}
                keyField="clave"
                customStyles={estilosTabla}
                progressPending={loading}
                progressComponent={esqueleto}
                noDataComponent={vacio}
                pagination
                paginationPerPage={POR_PAGINA}
                paginationRowsPerPageOptions={[25, 50, 100]}
                paginationResetDefaultPage={reinicio}
                paginationComponentOptions={{ rowsPerPageText: 'Filas por página', rangeSeparatorText: 'de' }}
                highlightOnHover
                pointerOnHover
                onRowClicked={setAbierta}
              />
            </div>

            <div className="md:hidden">
              {loading ? esqueleto : filtradas.length === 0 ? vacio : (
                <>
                  <ul className="divide-y divide-slate-200 border-t border-slate-200">
                    {filtradas.slice(0, visibles).map((v) => (
                      <li key={claveVenta(v)}>
                        <button type="button" onClick={() => setAbierta(v)}
                          className="flex w-full items-start justify-between gap-3 rounded-lg py-3 text-left text-[15px] transition-colors duration-150 active:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-marca-600">
                          <span className="min-w-0">
                            <span className="block text-base font-semibold tabular-nums text-slate-950">{comprobante(v)}</span>
                            <span className="block break-words text-slate-600">{cliente(v)}</span>
                            <span className="block tabular-nums text-slate-600">{emision(v)}</span>
                          </span>
                          <span className="flex shrink-0 flex-col items-end gap-1.5">
                            <TotalVenta venta={v} className="text-base font-semibold" />
                            <EstadoVenta venta={v} />
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                  {filtradas.length > visibles && <Boton icono={ChevronDown} className="mt-3 w-full" onClick={() => setVisibles((n) => n + POR_PAGINA)}>Ver más ventas</Boton>}
                </>
              )}
            </div>
          </section>
        )}
      </div>

      {abierta && <ViewModal key={claveVenta(abierta)} venta={abierta} onClose={() => setAbierta(null)} onCambio={loadVentas} />}
    </MainLayout>
  );
};

export default VentasIndex;
