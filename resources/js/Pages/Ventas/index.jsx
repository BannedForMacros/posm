// Ventas registradas: buscar una, ver su detalle, reimprimirla, anularla o devolver.
import React, { useMemo, useState } from 'react';
import { usePage } from '@inertiajs/react';
import { ChevronDown, Eye, Printer, ReceiptText, ScanBarcode, SearchX } from 'lucide-react';
import { Acciones, AvisoError, Boton, BotonIcono, Buscador, Cifras, Esqueleto, ListaConTabla, Pagina, Selector, Tabla, Vacio, foco, toast } from '@/Components/kit';
import { cn } from '@/lib/utils';
import { contienePalabras } from '@/Pages/Caja/utils/tabla';
import { EstadoVenta, TotalVenta } from './components/EstadoVenta';
import ViewModal from './components/ViewModal';
import { useVentas } from './hooks/useVentas';
import { emision, formatoFecha, formatoHora } from './utils/fecha';
import { imprimirVenta } from './utils/ticket';
import { formatoSoles } from './utils/venta';
import { ANULADA, DEVUELTA, VIGENTE, claveVenta, comprobante, estadoVenta } from './utils/ventas';

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Setiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const POR_PAGINA = 25;
const FILTROS = { texto: '', estado: '', mes: '', anio: '' };

const cliente = (v) => v.RAZONSOCIALCLI || 'Clientes varios';
const documento = (v) => String(v.NUMERODOCUMENTOCLI ?? '').replace(/^-$/, '');
const imprimir = (v) => imprimirVenta(v, { copia: true, alFallar: () => toast('No se pudo preparar la impresión', 'error') });
const monto = (n) => <span className="whitespace-nowrap text-xl sm:text-2xl">{formatoSoles(n)}</span>;

// pointer-events-none deja que el clic sobre el texto también abra el detalle de la fila.
const DosLineas = ({ arriba, abajo, className }) => (
  <div className={cn('pointer-events-none min-w-0 py-1', className)}><div className="break-words font-medium text-slate-950">{arriba}</div>{abajo && <div className="break-words text-sm text-slate-600">{abajo}</div>}</div>
);

/** Lo que suman las ventas que se están viendo. Quien no administra solo ve cuántas: con cierre a ciegas no debe saber cuánto se vendió. */
const Resumen = ({ ventas, periodo, conMontos }) => {
  const de = (estado) => ventas.filter((v) => estadoVenta(v) === estado);
  const [anuladas, devueltas] = [de(ANULADA), de(DEVUELTA)];
  const cuentan = ventas.length - anuladas.length;
  const suma = (lista, campo) => lista.reduce((s, v) => s + (Number(v[campo]) || 0), 0);
  const bruto = suma(ventas, 'TOTAL_VENTA') - suma(anuladas, 'TOTAL_VENTA');
  const devuelto = suma(devueltas, 'devuelto');
  const n = (x) => x.toLocaleString('es-PE');
  return (
    <Cifras cifras={conMontos ? [
      { nombre: 'Vendido', valor: monto(bruto - devuelto), nota: periodo },
      { nombre: 'Ventas', valor: n(cuentan), nota: cuentan ? `${formatoSoles(bruto / cuentan)} en promedio` : null },
      { nombre: 'Con devolución', valor: n(devueltas.length), nota: devuelto > 0 ? `${formatoSoles(devuelto)} devueltos` : 'Ninguna' },
      { nombre: 'Anuladas', valor: n(anuladas.length), nota: anuladas.length ? `${formatoSoles(suma(anuladas, 'TOTAL_VENTA'))} sin cobrar` : 'Ninguna' },
    ] : [
      { nombre: 'Ventas', valor: n(cuentan), nota: periodo },
      { nombre: 'Con devolución', valor: n(devueltas.length) },
      { nombre: 'Anuladas', valor: n(anuladas.length) },
    ]} />
  );
};

const VentasIndex = () => {
  const { empresaActual } = usePage().props;
  const { ventas, loading, error, loadVentas } = useVentas();
  const [filtros, setFiltros] = useState(FILTROS);
  const [visibles, setVisibles] = useState(POR_PAGINA);
  const [reinicio, setReinicio] = useState(false);
  const [abierta, setAbierta] = useState(null);

  const cambiar = (nuevos) => {
    setFiltros((f) => ({ ...f, ...nuevos }));
    setVisibles(POR_PAGINA);
    setReinicio((r) => !r);
  };
  const filtrar = (campo) => (valor) => cambiar({ [campo]: valor });

  const anios = useMemo(() => [...new Set(ventas.map((v) => String(v.FEMI_VENTA ?? '').slice(0, 4)).filter((a) => /^\d{4}$/.test(a)))].sort().reverse(), [ventas]);
  const filtradas = useMemo(() => ventas.filter((v) => {
    // Se compara el texto 'AAAA-MM-DD': con new Date() el día 1 caía en el mes anterior.
    const [anio, mes] = String(v.FEMI_VENTA ?? '').split('-');
    return (!filtros.anio || anio === filtros.anio) && (!filtros.mes || Number(mes) === Number(filtros.mes))
      && (!filtros.estado || estadoVenta(v) === filtros.estado)
      && contienePalabras(`${comprobante(v)} ${cliente(v)} ${v.NUMERODOCUMENTOCLI ?? ''}`, filtros.texto);
  }), [ventas, filtros]);

  const mes = filtros.mes && MESES[filtros.mes - 1];
  const periodo = filtros.texto || filtros.estado ? 'De lo que estás viendo' : mes ? `${mes}${filtros.anio ? ` de ${filtros.anio}` : ' de todos los años'}` : filtros.anio ? `En ${filtros.anio}` : 'En todo el historial';

  // `right` va como número: con `true` el navegador se queja en la consola.
  const columnas = [
    { name: 'Venta', selector: comprobante, sortable: true, grow: 1.5, cell: (v) => <DosLineas className="tabular-nums" arriba={comprobante(v)} /> },
    { name: 'Fecha', selector: (v) => `${v.FEMI_VENTA ?? ''} ${v.HORAEMISION ?? ''}`, sortable: true, grow: 1, cell: (v) => <DosLineas className="tabular-nums" arriba={formatoFecha(v.FEMI_VENTA)} abajo={formatoHora(v.HORAEMISION)} /> },
    { name: 'Cliente', selector: cliente, sortable: true, grow: 2.4, cell: (v) => <DosLineas arriba={cliente(v)} abajo={documento(v) && `${v.TIPODOCUMENTOCLI || 'Documento'} ${documento(v)}`} /> },
    { name: 'Atendió', selector: (v) => v.CREA_USUARIO ?? '', sortable: true, grow: 1.2, cell: (v) => <span className="pointer-events-none break-words text-slate-700">{v.CREA_USUARIO || '—'}</span> },
    { name: 'Total', selector: (v) => Number(v.TOTAL_VENTA) || 0, sortable: true, right: 1, grow: 1.4,
      cell: (v) => <DosLineas className="flex flex-col items-end gap-1 text-right" arriba={<TotalVenta venta={v} className="font-semibold" />} abajo={<EstadoVenta venta={v} />} /> },
    { name: '', width: '116px', right: 1, cell: (v) => (
      <Acciones>
        <BotonIcono icono={Printer} etiqueta={`Reimprimir ${comprobante(v)}`} onClick={() => imprimir(v)} />
        <BotonIcono icono={Eye} etiqueta={`Ver ${comprobante(v)}`} onClick={() => setAbierta(v)} />
      </Acciones>
    ) },
  ];

  const filtrando = Object.values(filtros).some(Boolean);
  const vacio = filtrando && ventas.length
    ? <Vacio icono={SearchX} titulo="Ninguna venta coincide" detalle="Prueba con otra palabra o quita los filtros."><Boton onClick={() => cambiar(FILTROS)}>Ver todas</Boton></Vacio>
    : <Vacio icono={ReceiptText} titulo="Aún no hay ventas" detalle="Las que cobres en el punto de venta aparecerán aquí."><Boton href="/pos" variante="cobrar" icono={ScanBarcode}>Vender</Boton></Vacio>;

  return (
    <Pagina titulo="Ventas" descripcion="Busca una venta para ver su detalle, reimprimirla, anularla o devolver."
      acciones={<Boton href="/pos" variante="cobrar" icono={ScanBarcode}>Nueva venta</Boton>}>
      <AvisoError onReintentar={loadVentas}>{error}</AvisoError>

      {!(error && ventas.length === 0) && (
        <>
          {loading ? <Esqueleto className="h-[104px] rounded-tarjeta" />
            : ventas.length > 0 && <Resumen ventas={filtradas} periodo={periodo} conMontos={['admin', 'superadmin'].includes(empresaActual?.rol)} />}

          <ListaConTabla
            filtros={(
              <>
                <Buscador valor={filtros.texto} onCambio={filtrar('texto')} placeholder="Número, cliente o documento" />
                <Selector aria-label="Filtrar por estado" valor={filtros.estado} onCambio={filtrar('estado')} className="w-full sm:w-auto">
                  <option value="">Todos los estados</option>
                  <option value={VIGENTE}>Sin cambios</option>
                  <option value={DEVUELTA}>Con devolución</option>
                  <option value={ANULADA}>Anuladas</option>
                </Selector>
                <div className="flex w-full gap-2 sm:w-auto">
                  <Selector aria-label="Filtrar por mes" valor={filtros.mes} onCambio={filtrar('mes')} className="min-w-0 flex-1 sm:flex-none">
                    <option value="">Todos los meses</option>
                    {MESES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
                  </Selector>
                  <Selector aria-label="Filtrar por año" valor={filtros.anio} onCambio={filtrar('anio')} className="min-w-0 flex-1 sm:flex-none">
                    <option value="">Todos los años</option>
                    {anios.map((a) => <option key={a} value={a}>{a}</option>)}
                  </Selector>
                </div>
              </>
            )}
            resumen={!loading && `${filtradas.length.toLocaleString('es-PE')} ${filtradas.length === 1 ? 'comprobante' : 'comprobantes'}`}>
            <div className="hidden lg:block">
              <Tabla columnas={columnas} datos={filtradas} cargando={loading} vacio={vacio} keyField="clave" porPagina={POR_PAGINA}
                paginationResetDefaultPage={reinicio} pointerOnHover onRowClicked={setAbierta} />
            </div>

            <div className="border-t border-slate-200 lg:hidden">
              {loading ? <div className="space-y-3 p-5" role="status" aria-label="Cargando ventas">{[0, 1, 2, 3, 4].map((i) => <Esqueleto key={i} className="h-14" />)}</div>
                : filtradas.length === 0 ? vacio : (
                  <>
                    <ul className="divide-y divide-slate-100">
                      {filtradas.slice(0, visibles).map((v) => (
                        <li key={claveVenta(v)}>
                          <button type="button" onClick={() => setAbierta(v)}
                            className={cn('flex w-full items-start justify-between gap-3 px-5 py-3.5 text-left transition-colors duration-150 active:bg-slate-100', foco, 'focus-visible:ring-inset focus-visible:ring-offset-0')}>
                            <span className="min-w-0">
                              <span className="block break-words font-semibold text-slate-950">{cliente(v)}</span>
                              <span className="block text-sm tabular-nums text-slate-600">{comprobante(v)}</span>
                              <span className="block text-sm tabular-nums text-slate-600">{emision(v)}</span>
                            </span>
                            <span className="flex shrink-0 flex-col items-end gap-1.5">
                              <TotalVenta venta={v} className="text-base font-semibold" />
                              <EstadoVenta venta={v} />
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                    {filtradas.length > visibles && <div className="border-t border-slate-100 p-4"><Boton icono={ChevronDown} className="w-full" onClick={() => setVisibles((n) => n + POR_PAGINA)}>Ver más ventas</Boton></div>}
                  </>
                )}
            </div>
          </ListaConTabla>
        </>
      )}

      {abierta && <ViewModal key={claveVenta(abierta)} venta={abierta} onClose={() => setAbierta(null)} onCambio={loadVentas} />}
    </Pagina>
  );
};

export default VentasIndex;
