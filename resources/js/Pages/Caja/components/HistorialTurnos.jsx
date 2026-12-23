// Historial de turnos de la empresa: tabla en escritorio, lista en pantallas chicas. Se imprime desde el detalle.
import React, { useMemo, useState } from 'react';
import { ChevronDown, Eye, History, LockKeyhole, Printer } from 'lucide-react';
import { Acciones, Boton, BotonIcono, Buscador, Esqueleto, Insignia, ListaConTabla, Selector, Tabla, Vacio } from '@/Components/kit';
import { formatoSoles } from '@/Pages/Ventas/utils/venta';
import { imprimirTurno, tramo } from '../utils/caja';
import { contienePalabras } from '../utils/tabla';
import { Diferencia } from './comunes';

const POR_PAGINA = 15;

// pointer-events-none deja que el clic sobre el texto también abra el detalle de la fila.
const DosLineas = ({ arriba, abajo, className = '' }) => (
  <div className={`pointer-events-none min-w-0 py-1 ${className}`}><p className="break-words font-medium text-slate-950">{arriba}</p>{abajo && <p className="break-words text-sm text-slate-600">{abajo}</p>}</div>
);
const ventas = (t) => { const n = t.resumen?.ventas ?? 0; return `${n} ${n === 1 ? 'venta' : 'ventas'}`; };

const HistorialTurnos = ({ turnos, cargando, administra, onVer, onCerrar }) => {
  const [busqueda, setBusqueda] = useState('');
  const [estado, setEstado] = useState('');
  const [visibles, setVisibles] = useState(POR_PAGINA);

  const filtrados = useMemo(
    () => turnos.filter((t) => (!estado || t.estado === estado) && contienePalabras(`${t.id} ${t.cajero ?? ''} ${t.caja?.nombre ?? ''}`, busqueda)),
    [turnos, busqueda, estado],
  );
  const buscando = Boolean(busqueda || estado) && turnos.length > 0;
  const puedeCerrar = (t) => administra && t.estado === 'abierto' && !t.es_mio;
  const veMontos = turnos.some((t) => !t.a_ciegas);
  const vacio = <Vacio icono={History} titulo="Aún no hay turnos" detalle="Aquí verás cada apertura y cierre de caja." />;

  // `right` va como número: con `true` el navegador se queja en la consola.
  const columnas = [
    { name: 'Cuándo', selector: (t) => t.abierto_en ?? '', sortable: true, grow: 1.6, cell: (t) => { const [dia, horas] = tramo(t.abierto_en, t.cerrado_en); return <DosLineas arriba={dia} abajo={horas} />; } },
    { name: 'Caja y cajero', selector: (t) => `${t.caja?.nombre ?? ''} ${t.cajero ?? ''}`, sortable: true, grow: 1.5, cell: (t) => <DosLineas arriba={t.caja?.nombre ?? 'Sin caja'} abajo={`${t.cajero ?? 'Sin cajero'}, turno ${t.id}`} /> },
    { name: veMontos ? 'Vendido' : 'Ventas', selector: (t) => (veMontos ? t.resumen?.total ?? -1 : t.resumen?.ventas ?? 0), sortable: true, right: 1, grow: 1,
      cell: (t) => (t.resumen?.total !== undefined ? <DosLineas className="text-right tabular-nums" arriba={formatoSoles(t.resumen.total)} abajo={ventas(t)} /> : <DosLineas className="text-right" arriba={ventas(t)} />) },
    { name: 'Contado', selector: (t) => t.efectivo_contado ?? -1, sortable: true, right: 1, grow: 1, cell: (t) => <span className="pointer-events-none whitespace-nowrap tabular-nums">{t.efectivo_contado === null ? '—' : formatoSoles(t.efectivo_contado)}</span> },
    { name: 'Resultado', selector: (t) => (t.estado === 'abierto' ? -1e9 : t.diferencia ?? 0), sortable: true, right: 1, grow: 1.1,
      cell: (t) => (t.estado === 'abierto' ? <Insignia tono="bien">Abierto</Insignia> : t.a_ciegas ? <Insignia>Cerrado</Insignia> : <span className="pointer-events-none"><Diferencia valor={t.diferencia} /></span>) },
    { name: '', width: '116px', right: 1, cell: (t) => (
      <Acciones>
        {puedeCerrar(t) && <BotonIcono icono={LockKeyhole} etiqueta={`Cerrar el turno de ${t.cajero ?? 'otra persona'}`} onClick={() => onCerrar(t)} />}
        <BotonIcono icono={Eye} etiqueta={`Ver turno ${t.id}`} onClick={() => onVer(t)} />
      </Acciones>
    ) },
  ];

  return (
    <ListaConTabla
      filtros={(
        <>
          <h2 className="mr-3 w-full text-[17px] font-semibold text-slate-950 md:w-auto">Turnos</h2>
          <Buscador valor={busqueda} onCambio={(v) => { setBusqueda(v); setVisibles(POR_PAGINA); }} placeholder="Caja, cajero o número" className="sm:w-72" />
          <Selector aria-label="Filtrar por estado" valor={estado} onCambio={(v) => { setEstado(v); setVisibles(POR_PAGINA); }} className="w-full sm:w-auto">
            <option value="">Todos</option>
            <option value="abierto">Abiertos</option>
            <option value="cerrado">Cerrados</option>
          </Selector>
        </>
      )}
      resumen={!cargando && `${filtrados.length} ${filtrados.length === 1 ? 'turno' : 'turnos'}`}
    >
      <div className="hidden lg:block">
        <Tabla columnas={columnas} datos={filtrados} cargando={cargando} buscando={buscando} vacio={vacio} porPagina={POR_PAGINA} pointerOnHover onRowClicked={onVer} />
      </div>

      <div className="border-t border-slate-200 lg:hidden">
        {cargando ? <div className="space-y-3 p-5" role="status" aria-label="Cargando turnos">{[0, 1, 2, 3].map((i) => <Esqueleto key={i} className="h-14" />)}</div>
          : filtrados.length === 0 ? (buscando ? <Vacio icono={History} titulo="Sin coincidencias" detalle="Prueba con otra palabra o quita los filtros." /> : vacio) : (
            <>
              <ul className="divide-y divide-slate-100">
                {filtrados.slice(0, visibles).map((t) => {
                  const [dia, horas] = tramo(t.abierto_en, t.cerrado_en);
                  return (
                    <li key={t.id} className="px-5 py-3.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-950">{dia}</p>
                          <p className="text-sm text-slate-600">{horas}</p>
                          <p className="break-words text-sm text-slate-600">{t.caja?.nombre ?? 'Sin caja'}, {t.cajero}</p>
                        </div>
                        <div className="shrink-0 text-right">
                          {t.resumen?.total !== undefined ? <p className="font-semibold tabular-nums text-slate-950">{formatoSoles(t.resumen.total)}</p> : <p className="font-semibold text-slate-950">{ventas(t)}</p>}
                          {t.estado === 'abierto' ? <Insignia tono="bien" className="mt-1.5">Abierto</Insignia> : !t.a_ciegas && <p className="text-sm"><Diferencia valor={t.diferencia} /></p>}
                        </div>
                      </div>
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        <Boton tamano="sm" icono={Eye} onClick={() => onVer(t)}>Ver</Boton>
                        <Boton tamano="sm" icono={Printer} onClick={() => imprimirTurno(t.id)}>Imprimir</Boton>
                        {puedeCerrar(t) && <Boton tamano="sm" icono={LockKeyhole} onClick={() => onCerrar(t)}>Cerrar turno</Boton>}
                      </div>
                    </li>
                  );
                })}
              </ul>
              {filtrados.length > visibles && <div className="border-t border-slate-100 p-4"><Boton icono={ChevronDown} className="w-full" onClick={() => setVisibles((v) => v + POR_PAGINA)}>Ver más turnos</Boton></div>}
            </>
          )}
      </div>
    </ListaConTabla>
  );
};

export default HistorialTurnos;
