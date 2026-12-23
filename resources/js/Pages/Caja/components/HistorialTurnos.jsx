// Historial de turnos de la empresa: tabla en escritorio, lista en el celular.
import React, { useMemo, useState } from 'react';
import DataTable from 'react-data-table-component';
import { ChevronDown, Eye, LockKeyhole, Printer, Search } from 'lucide-react';
import { customStyles } from '@/Pages/ArticuloManage/styles/tableStyles';
import { formatoSoles } from '@/Pages/Ventas/utils/venta';
import { fechaHora, imprimirTurno } from '../utils/caja';
import { Boton, BotonIcono, Diferencia, claseInput } from './comunes';

const POR_PAGINA = 15;

const estilos = {
  ...customStyles,
  headRow: { style: { ...customStyles.headRow.style, backgroundColor: '#020617', fontSize: '15px' } },
  headCells: { style: { fontSize: '15px', paddingLeft: '12px', paddingRight: '12px' } },
  rows: { ...customStyles.rows, style: { ...customStyles.rows.style, fontSize: '15px', color: '#0f172a', minHeight: '56px' } },
  cells: { style: { paddingLeft: '12px', paddingRight: '12px' } },
  pagination: { style: { fontSize: '15px', color: '#334155' } },
};

const normalizar = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const Abierto = () => (
  <span className="inline-flex items-center gap-1.5 font-medium text-green-700" data-tag="allowRowEvents">
    <span className="h-2 w-2 rounded-full bg-green-600" aria-hidden="true" /> Abierto
  </span>
);

// data-tag deja que el clic sobre el texto también abra el detalle de la fila.
const T = ({ children, className = '' }) => <span data-tag="allowRowEvents" className={className}>{children}</span>;
const Dinero = ({ n }) => <T className="whitespace-nowrap tabular-nums">{n === null || n === undefined ? '—' : formatoSoles(n)}</T>;

const HistorialTurnos = ({ turnos, cargando, administra, onVer, onCerrar }) => {
  const [busqueda, setBusqueda] = useState('');
  const [estado, setEstado] = useState('');
  const [visibles, setVisibles] = useState(POR_PAGINA);

  const filtrados = useMemo(() => {
    const palabras = normalizar(busqueda).split(/\s+/).filter(Boolean);
    return turnos.filter((t) => {
      if (estado && t.estado !== estado) return false;
      const texto = normalizar(`${t.id} ${t.cajero ?? ''} ${t.caja?.nombre ?? ''}`);
      return palabras.every((p) => texto.includes(p));
    });
  }, [turnos, busqueda, estado]);

  const puedeCerrar = (t) => administra && t.estado === 'abierto' && !t.es_mio;
  const veMontos = turnos.some((t) => !t.a_ciegas);

  const columnas = [
    { name: 'Turno', selector: (r) => r.id, sortable: true, width: '95px', cell: (r) => <T className="tabular-nums">{r.id}</T> },
    { name: 'Caja', selector: (r) => r.caja?.nombre ?? '', sortable: true, minWidth: '140px', cell: (r) => <T>{r.caja?.nombre ?? '—'}</T> },
    { name: 'Cajero', selector: (r) => r.cajero ?? '', sortable: true, minWidth: '140px', cell: (r) => <T>{r.cajero ?? '—'}</T> },
    { name: 'Apertura', selector: (r) => r.abierto_en ?? '', sortable: true, minWidth: '165px', cell: (r) => <T className="tabular-nums">{fechaHora(r.abierto_en)}</T> },
    { name: 'Cierre', selector: (r) => r.cerrado_en ?? '', sortable: true, minWidth: '165px', cell: (r) => (r.estado === 'abierto' ? <Abierto /> : <T className="tabular-nums">{fechaHora(r.cerrado_en)}</T>) },
    ...(veMontos ? [{ name: 'Vendido', selector: (r) => r.resumen?.total ?? -1, sortable: true, right: true, minWidth: '130px', cell: (r) => <Dinero n={r.resumen?.total} /> }] : []),
    { name: 'Contado', selector: (r) => r.efectivo_contado ?? -1, sortable: true, right: true, minWidth: '130px', cell: (r) => <Dinero n={r.efectivo_contado} /> },
    ...(veMontos ? [{ name: 'Diferencia', selector: (r) => r.diferencia ?? 0, sortable: true, right: true, minWidth: '155px', cell: (r) => <Diferencia valor={r.diferencia} /> }] : []),
    {
      name: '',
      width: administra ? '180px' : '120px',
      right: true,
      cell: (r) => (
        <div className="flex">
          {puedeCerrar(r) && <BotonIcono icono={LockKeyhole} etiqueta={`Cerrar el turno de ${r.cajero ?? 'otra persona'}`} onClick={() => onCerrar(r)} />}
          <BotonIcono icono={Eye} etiqueta={`Ver turno ${r.id}`} onClick={() => onVer(r)} />
          <BotonIcono icono={Printer} etiqueta={`Imprimir turno ${r.id}`} onClick={() => imprimirTurno(r.id)} />
        </div>
      ),
    },
  ];

  const esqueleto = (
    <div className="w-full space-y-2 py-3 motion-safe:animate-pulse" role="status" aria-label="Cargando turnos">
      {Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-12 rounded-lg bg-slate-100" />)}
    </div>
  );
  const vacio = (
    <p className="w-full py-10 text-center text-base text-slate-600">
      {turnos.length ? 'Ningún turno coincide con tu búsqueda.' : 'Aún no hay turnos. Aquí verás cada apertura y cierre de caja.'}
    </p>
  );

  return (
    <section className="rounded-xl bg-white p-4 shadow-sm sm:p-6">
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <h2 className="text-xl font-bold text-slate-950">Historial de turnos</h2>
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-500" aria-hidden="true" />
            <input type="search" value={busqueda} aria-label="Buscar turno" placeholder="Caja, cajero o número"
              onChange={(e) => { setBusqueda(e.target.value); setVisibles(POR_PAGINA); }} className={claseInput(false, 'mt-0 pl-10')} />
          </div>
          <select value={estado} aria-label="Filtrar por estado" onChange={(e) => { setEstado(e.target.value); setVisibles(POR_PAGINA); }}
            className={claseInput(false, 'mt-0 pr-9 sm:w-44')}>
            <option value="">Todos</option>
            <option value="abierto">Abiertos</option>
            <option value="cerrado">Cerrados</option>
          </select>
        </div>
      </div>

      <div className="hidden md:block">
        <DataTable
          columns={columnas}
          data={filtrados}
          customStyles={estilos}
          progressPending={cargando}
          progressComponent={esqueleto}
          noDataComponent={vacio}
          pagination
          paginationPerPage={POR_PAGINA}
          paginationComponentOptions={{ rowsPerPageText: 'Filas por página', rangeSeparatorText: 'de' }}
          highlightOnHover
          pointerOnHover
          onRowClicked={onVer}
        />
      </div>

      <div className="md:hidden">
        {cargando ? esqueleto : filtrados.length === 0 ? vacio : (
          <>
            <ul className="divide-y divide-slate-200 border-t border-slate-200">
              {filtrados.slice(0, visibles).map((t) => (
                <li key={t.id} className="py-3 text-[15px]">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="break-words text-base font-semibold text-slate-950">{t.caja?.nombre ?? `Turno ${t.id}`}</p>
                      <p className="text-slate-600">{t.cajero}, {fechaHora(t.abierto_en)}</p>
                    </div>
                    {t.estado === 'abierto' ? <Abierto /> : (
                      <div className="shrink-0 text-right">
                        <p className="font-semibold tabular-nums text-slate-950">{formatoSoles(t.efectivo_contado)}</p>
                        {!t.a_ciegas && <Diferencia valor={t.diferencia} />}
                      </div>
                    )}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Boton onClick={() => onVer(t)}>Ver</Boton>
                    <Boton icono={Printer} onClick={() => imprimirTurno(t.id)}>Imprimir</Boton>
                    {puedeCerrar(t) && <Boton icono={LockKeyhole} onClick={() => onCerrar(t)}>Cerrar turno</Boton>}
                  </div>
                </li>
              ))}
            </ul>
            {filtrados.length > visibles && (
              <Boton icono={ChevronDown} className="mt-3 w-full" onClick={() => setVisibles((v) => v + POR_PAGINA)}>Ver más turnos</Boton>
            )}
          </>
        )}
      </div>
    </section>
  );
};

export default HistorialTurnos;
