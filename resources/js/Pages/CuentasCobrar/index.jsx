// Ventas al crédito por cobrar: quién debe, cuánto y desde cuándo.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronDown, HandCoins, History, Phone, SearchX } from 'lucide-react';
import { Aviso, AvisoError, Boton, Buscador, Cifras, Entrada, Esqueleto, Insignia, ListaConTabla, Modal, Pagina, Pestanas, Selector, Tarjeta, Vacio, foco } from '@/Components/kit';
import { cn } from '@/lib/utils';
import { pedir, redondear } from '@/Pages/Caja/utils/caja';
import { contienePalabras } from '@/Pages/Caja/utils/tabla';
import { fechaCorta, plural } from '@/Pages/Compras/components/Lista';
import { formatoSoles } from '@/Pages/Ventas/utils/venta';
import CobroDeuda from './components/CobroDeuda';
import ListaCobros from './components/ListaCobros';

const POR_PAGINA = 20;

const Vencimiento = ({ cuenta }) => {
  const d = cuenta.dias_vencida;
  if (d > 0) return <Insignia tono="mal">Venció hace {plural(d, 'día', 'días')}</Insignia>;
  if (d === 0) return <Insignia tono="alerta">Vence hoy</Insignia>;
  return <Insignia>Vence el {fechaCorta(cuenta.vence)}</Insignia>;
};

/** A la izquierda quién es y cuánto debe en total; a la derecha, cada venta con su botón de cobrar. */
const Cliente = ({ cliente: c, onCobrar, onHistorial }) => (
  <li className="grid gap-x-8 gap-y-4 px-5 py-5 lg:grid-cols-[300px_minmax(0,1fr)]">
    <div className="min-w-0">
      <h2 className="break-words text-[17px] font-semibold leading-snug text-slate-950">{c.nombre}</h2>
      <p className="flex flex-wrap items-center gap-x-3 text-sm tabular-nums text-slate-600">
        {c.documento}
        {c.telefono && <a href={`tel:${c.telefono}`} className={cn('inline-flex min-h-[32px] items-center gap-1 rounded font-medium text-marca-700 hover:underline', foco)}><Phone className="h-3.5 w-3.5" aria-hidden="true" />{c.telefono}</a>}
      </p>
      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-4">
        <p className="whitespace-nowrap text-2xl font-bold tracking-tight tabular-nums text-slate-950"><span className="sr-only">Debe en total </span>{formatoSoles(c.deuda)}</p>
        <Boton tamano="sm" icono={History} variante="suave" className="-mr-3" onClick={() => onHistorial(c)} aria-label={`Ver los pagos de ${c.nombre}`}>Ver sus pagos</Boton>
      </div>
      {c.vencido > 0 && <p className="text-sm font-medium tabular-nums text-red-700">{c.vencido < c.deuda ? `${formatoSoles(c.vencido)} ya venció` : 'Todo ya venció'}</p>}
    </div>
    <ul className="min-w-0 divide-y divide-slate-200/80 self-start rounded-tarjeta border border-slate-200">
      {c.cuentas.map((d) => (
        <li key={d.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_190px_130px_auto]">
          <div className="min-w-0">
            <p className="break-words font-medium text-slate-950">Venta {d.comprobante}</p>
            <p className="text-sm tabular-nums text-slate-600">Del {fechaCorta(d.emitida)}</p>
          </div>
          <div className="row-start-2 sm:row-start-auto"><Vencimiento cuenta={d} /></div>
          <p className="col-start-2 row-start-1 text-right tabular-nums sm:col-start-auto sm:row-start-auto">
            <span className="block whitespace-nowrap font-semibold text-slate-950">{formatoSoles(d.saldo)}</span>
            {d.saldo < d.monto && <span className="block whitespace-nowrap text-sm text-slate-600">de {formatoSoles(d.monto)}</span>}
          </p>
          <Boton variante="cobrar" className="justify-self-end" onClick={() => onCobrar({ cliente: c, cuenta: d })} aria-label={`Cobrar ${formatoSoles(d.saldo)} a ${c.nombre}`}>Cobrar</Boton>
        </li>
      ))}
    </ul>
  </li>
);

const CuentasCobrarIndex = () => {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');
  const [vista, setVista] = useState('deudas');
  const [busqueda, setBusqueda] = useState('');
  const [soloVencidas, setSoloVencidas] = useState(false);
  const [visibles, setVisibles] = useState(POR_PAGINA);
  const [cobrando, setCobrando] = useState(null);
  const [historial, setHistorial] = useState({ abierto: false, cliente: null });

  const cargar = useCallback(async () => {
    const r = await pedir('/api/cuentas-cobrar');
    setError(r.ok ? '' : r.mensaje);
    if (r.ok) setDatos(r.data);
  }, []);
  useEffect(() => { cargar(); }, [cargar]);
  useEffect(() => { setVisibles(POR_PAGINA); }, [busqueda, soloVencidas]);

  const filtrados = useMemo(() => (datos?.clientes ?? []).filter((c) => (!soloVencidas || c.vencido > 0)
    && contienePalabras(`${c.nombre} ${c.documento ?? ''} ${c.telefono ?? ''} ${c.cuentas.map((d) => d.comprobante).join(' ')}`, busqueda)), [datos, soloVencidas, busqueda]);

  const t = datos?.totales;
  const proxima = useMemo(() => (datos?.clientes ?? []).flatMap((c) => c.cuentas.map((d) => ({ ...d, cliente: c.nombre }))).filter((d) => d.dias_vencida <= 0).sort((a, b) => b.dias_vencida - a.dias_vencida)[0], [datos]);

  return (
    <Pagina titulo="Cuentas por cobrar" descripcion="Lo que tus clientes deben de sus compras al crédito."
      acciones={<Pestanas valor={vista} onCambio={setVista} etiqueta="Qué ver" opciones={[{ valor: 'deudas', nombre: 'Quién debe', cuenta: t?.clientes }, { valor: 'cobros', nombre: 'Cobros recibidos' }]} />}>
      <AvisoError onReintentar={cargar}>{error}</AvisoError>

      {vista === 'cobros' ? <Entrada key="cobros"><ListaCobros /></Entrada> : !datos ? !error && (
        <div className="space-y-5" role="status" aria-label="Cargando deudas">
          <Esqueleto className="h-[106px] rounded-tarjeta" />
          <Tarjeta><div className="space-y-4">{[0, 1, 2].map((i) => <Esqueleto key={i} className="h-24" />)}</div></Tarjeta>
        </div>
      ) : t.clientes === 0 ? (
        <Tarjeta sinRelleno>
          <Vacio icono={HandCoins} titulo="Nadie te debe" detalle="Cuando cobres una venta con “Crédito” en el punto de venta, aparecerá aquí. El límite de cada cliente se pone en Clientes.">
            <Boton href="/clientes">Ir a Clientes</Boton>
          </Vacio>
        </Tarjeta>
      ) : (
        <Entrada key="deudas" className="space-y-5">
          {!datos.turno_abierto && <Aviso tono="alerta" acciones={<Boton tamano="sm" href="/caja">Abrir mi caja</Boton>}>Para cobrar necesitas tu turno de caja abierto.</Aviso>}
          <Cifras cifras={[
            { nombre: 'Te deben', valor: formatoSoles(t.por_cobrar), nota: plural(t.clientes, 'cliente', 'clientes') },
            { nombre: 'Ya venció', valor: formatoSoles(t.vencido), tono: t.vencido > 0 ? 'alerta' : undefined, nota: t.clientes_vencidos > 0 ? `${plural(t.clientes_vencidos, 'cliente', 'clientes')}` : 'Todos están al día' },
            { nombre: 'Por vencer', valor: formatoSoles(redondear(t.por_cobrar - t.vencido)), nota: proxima ? `Lo próximo: ${proxima.dias_vencida === 0 ? 'hoy' : fechaCorta(proxima.vence)}, ${proxima.cliente}` : 'Nada pendiente a futuro' },
          ]} />
          <ListaConTabla
            filtros={(
              <>
                <Buscador valor={busqueda} onCambio={setBusqueda} placeholder="Cliente, documento, teléfono o venta" />
                <Selector valor={soloVencidas ? 'vencidas' : ''} onCambio={(v) => setSoloVencidas(v === 'vencidas')} aria-label="Filtrar deudas" className="flex-1 sm:flex-none">
                  <option value="">Todas las deudas</option>
                  <option value="vencidas">Solo con algo vencido</option>
                </Selector>
              </>
            )}
            resumen={filtrados.length > 0 && plural(filtrados.length, 'cliente', 'clientes')}>
            <div className="border-t border-slate-200">
              {filtrados.length === 0
                ? <Vacio icono={SearchX} titulo={busqueda.trim() ? 'Sin coincidencias' : 'Nadie tiene deudas vencidas'} detalle={busqueda.trim() ? 'Ningún cliente con deuda coincide con tu búsqueda.' : 'Todos están dentro de su plazo.'} />
                : <ul className="divide-y divide-slate-200">{filtrados.slice(0, visibles).map((c) => <Cliente key={c.id} cliente={c} onCobrar={setCobrando} onHistorial={(cliente) => setHistorial({ abierto: true, cliente })} />)}</ul>}
              {filtrados.length > visibles && <div className="border-t border-slate-200 p-4"><Boton icono={ChevronDown} className="w-full" onClick={() => setVisibles((n) => n + POR_PAGINA)}>Ver más clientes ({filtrados.length - visibles})</Boton></div>}
            </div>
          </ListaConTabla>
        </Entrada>
      )}

      <CobroDeuda deuda={cobrando} formas={datos?.formas_pago ?? []} turnoAbierto={datos?.turno_abierto} onClose={() => setCobrando(null)} onCobrado={cargar} />

      <Modal abierto={historial.abierto} onCerrar={() => setHistorial((h) => ({ ...h, abierto: false }))} titulo="Pagos recibidos" detalle={historial.cliente?.nombre} sinRelleno>
        {historial.cliente && <ListaCobros clienteId={historial.cliente.id} />}
      </Modal>
    </Pagina>
  );
};

export default CuentasCobrarIndex;
