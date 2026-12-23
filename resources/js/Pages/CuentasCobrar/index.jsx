// Ventas al crédito por cobrar: quién debe, cuánto y desde cuándo.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import { ChevronDown, History, Search } from 'lucide-react';
import MainLayout from '@/Layouts/MainLayout';
import Modal from '@/Components/ui/Modal';
import { cn } from '@/lib/utils';
import { AvisoError, Boton, Entrada, claseInput } from '@/Pages/Caja/components/comunes';
import { pedir } from '@/Pages/Caja/utils/caja';
import { contienePalabras } from '@/Pages/Caja/utils/tabla';
import { formatoSoles } from '@/Pages/Ventas/utils/venta';
import CobroDeuda from './components/CobroDeuda';
import ListaCobros from './components/ListaCobros';

const POR_PAGINA = 20;
const fecha = (iso) => iso.split('-').reverse().join('/');
const dias = (n) => `${n} ${n === 1 ? 'día' : 'días'}`;

const Vencimiento = ({ cuenta }) => {
  const d = cuenta.dias_vencida;
  if (d > 0) return <span className="font-medium text-red-700">Venció hace {dias(d)}</span>;
  if (d === 0) return <span className="font-medium text-amber-700">Vence hoy</span>;
  return <span className="text-slate-600">Vence el {fecha(cuenta.vence)}</span>;
};

const Total = ({ nombre, valor, detalle, alerta }) => (
  <div className="min-w-0">
    <dt className="text-[15px] text-slate-600">{nombre}</dt>
    <dd className={cn('mt-0.5 break-words text-2xl font-bold tabular-nums sm:text-3xl', alerta ? 'text-red-700' : 'text-slate-950')}>{valor}</dd>
    {detalle && <dd className="mt-0.5 text-[15px] text-slate-600">{detalle}</dd>}
  </div>
);

const Cliente = ({ cliente: c, onCobrar, onHistorial }) => (
  <li className="px-4 py-5 sm:px-6">
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <h2 className="break-words text-lg font-semibold text-slate-950">{c.nombre}</h2>
        <p className="text-[15px] text-slate-600">
          {c.documento}
          {c.telefono && <>{c.documento && ' · '}<a href={`tel:${c.telefono}`} className="inline-flex min-h-[44px] items-center font-medium text-marca-700 underline sm:min-h-0">{c.telefono}</a></>}
        </p>
      </div>
      <div className="flex items-center justify-between gap-4">
        <p className="sm:text-right">
          <span className="block whitespace-nowrap text-xl font-bold tabular-nums text-slate-950">{formatoSoles(c.deuda)}</span>
          {c.vencido > 0 && c.vencido < c.deuda && <span className="block whitespace-nowrap text-[15px] tabular-nums text-red-700">{formatoSoles(c.vencido)} vencido</span>}
        </p>
        <Boton icono={History} onClick={() => onHistorial(c)} aria-label={`Pagos de ${c.nombre}`}>Pagos</Boton>
      </div>
    </div>
    <ul className="mt-3 divide-y divide-slate-100 border-t border-slate-200">
      {c.cuentas.map((d) => (
        <li key={d.id} className="flex items-center justify-between gap-3 py-2.5 text-[15px]">
          <div className="min-w-0">
            <p className="break-words text-slate-950">Venta {d.comprobante}, del {fecha(d.emitida)}</p>
            <p><Vencimiento cuenta={d} />{d.saldo < d.monto && <span className="text-slate-600">. Compró por {formatoSoles(d.monto)}</span>}</p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-x-4 gap-y-1 sm:flex-row sm:items-center">
            <span className="whitespace-nowrap text-base font-semibold tabular-nums text-slate-950">{formatoSoles(d.saldo)}</span>
            <Boton variante="primario" onClick={() => onCobrar({ cliente: c, cuenta: d })} aria-label={`Cobrar ${formatoSoles(d.saldo)} a ${c.nombre}`}>Cobrar</Boton>
          </div>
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
  const [historial, setHistorial] = useState(null);

  const cargar = useCallback(async () => {
    const r = await pedir('/api/cuentas-cobrar');
    setError(r.ok ? '' : r.mensaje);
    if (r.ok) setDatos(r.data);
  }, []);
  useEffect(() => { cargar(); }, [cargar]);

  const filtrados = useMemo(() => (datos?.clientes ?? []).filter((c) => (!soloVencidas || c.vencido > 0)
    && contienePalabras(`${c.nombre} ${c.documento ?? ''} ${c.telefono ?? ''} ${c.cuentas.map((d) => d.comprobante).join(' ')}`, busqueda)), [datos, soloVencidas, busqueda]);

  const t = datos?.totales;

  return (
    <MainLayout>
      <Head title="Cuentas por cobrar" />
      <div className="w-full space-y-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-950">Cuentas por cobrar</h1>
            <p className="mt-0.5 text-base text-slate-600">Lo que tus clientes deben de sus compras al crédito.</p>
          </div>
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-200 p-1" role="radiogroup" aria-label="Qué ver">
            {[['deudas', 'Quién debe'], ['cobros', 'Cobros recibidos']].map(([clave, texto]) => (
              <button key={clave} type="button" role="radio" aria-checked={vista === clave} onClick={() => setVista(clave)}
                className={cn('min-h-[44px] rounded-md px-4 text-[15px] font-semibold transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-marca-500',
                  vista === clave ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-700 hover:text-slate-950')}>
                {texto}
              </button>
            ))}
          </div>
        </div>

        <AvisoError onReintentar={cargar}>{error}</AvisoError>

        {vista === 'cobros' ? (
          <Entrada key="cobros"><section className="rounded-xl bg-white p-4 shadow-sm sm:p-6"><ListaCobros /></section></Entrada>
        ) : !datos ? !error && (
          <div className="space-y-4 rounded-xl bg-white p-6 shadow-sm motion-safe:animate-pulse" role="status" aria-label="Cargando deudas">
            <div className="h-16 rounded-lg bg-slate-100" />
            {[0, 1, 2].map((i) => <div key={i} className="h-24 rounded-lg bg-slate-100" />)}
          </div>
        ) : t.clientes === 0 ? (
          <Entrada key="nadie">
            <section className="rounded-xl bg-white px-6 py-14 text-center shadow-sm">
              <h2 className="text-xl font-bold text-slate-950">Nadie te debe</h2>
              <p className="mx-auto mt-1 max-w-[56ch] text-base text-slate-600">Cuando cobres una venta con “Crédito” en el punto de venta, aparecerá aquí. El límite de cada cliente se pone en <Link href="/clientes" className="font-semibold text-marca-700 underline">Clientes</Link>.</p>
            </section>
          </Entrada>
        ) : (
          <Entrada key="deudas" className="space-y-6">
            {!datos.turno_abierto && (
              <p className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-[15px] text-amber-900">
                Para cobrar necesitas tu turno de caja abierto.
                <Link href="/caja" className="inline-flex min-h-[44px] items-center font-semibold underline">Abrir mi caja</Link>
              </p>
            )}
            <section className="rounded-xl bg-white shadow-sm">
              <dl className="grid grid-cols-1 gap-x-6 gap-y-4 border-b border-slate-200 p-4 min-[420px]:grid-cols-2 sm:grid-cols-3 sm:p-6">
                <Total nombre="Te deben" valor={formatoSoles(t.por_cobrar)} />
                <Total nombre="Ya venció" valor={formatoSoles(t.vencido)} alerta={t.vencido > 0} detalle={t.clientes_vencidos > 0 ? `${t.clientes_vencidos} ${t.clientes_vencidos === 1 ? 'cliente' : 'clientes'}` : 'Todos están al día'} />
                <Total nombre="Clientes que deben" valor={t.clientes} />
              </dl>
              <div className="flex flex-col gap-2 border-b border-slate-200 p-4 sm:flex-row sm:px-6">
                <div className="relative sm:w-96">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-500" aria-hidden="true" />
                  <input type="search" value={busqueda} aria-label="Buscar cliente" placeholder="Cliente, documento, teléfono o venta" className={claseInput(false, 'mt-0 pl-10')}
                    onChange={(e) => { setBusqueda(e.target.value); setVisibles(POR_PAGINA); }} />
                </div>
                <select value={soloVencidas ? 'vencidas' : ''} aria-label="Filtrar deudas" className={claseInput(false, 'mt-0 pr-9 sm:w-52')} onChange={(e) => { setSoloVencidas(e.target.value === 'vencidas'); setVisibles(POR_PAGINA); }}>
                  <option value="">Todas las deudas</option>
                  <option value="vencidas">Solo con algo vencido</option>
                </select>
              </div>
              {filtrados.length === 0 ? (
                <p className="px-6 py-10 text-center text-base text-slate-600">{busqueda ? 'Ningún cliente con deuda coincide con tu búsqueda.' : 'Nadie tiene deudas vencidas.'}</p>
              ) : (
                <ul className="divide-y divide-slate-200">
                  {filtrados.slice(0, visibles).map((c) => <Cliente key={c.id} cliente={c} onCobrar={setCobrando} onHistorial={setHistorial} />)}
                </ul>
              )}
              {filtrados.length > visibles && (
                <div className="border-t border-slate-200 p-4"><Boton icono={ChevronDown} className="w-full" onClick={() => setVisibles((n) => n + POR_PAGINA)}>Ver más clientes ({filtrados.length - visibles})</Boton></div>
              )}
            </section>
          </Entrada>
        )}
      </div>

      <CobroDeuda deuda={cobrando} formas={datos?.formas_pago ?? []} turnoAbierto={datos?.turno_abierto} onClose={() => setCobrando(null)} onCobrado={cargar} />

      <Modal isOpen={Boolean(historial)} onClose={() => setHistorial(null)} title={historial ? `Pagos de ${historial.nombre}` : ''}>
        {historial && <div className="p-1"><ListaCobros clienteId={historial.id} /></div>}
      </Modal>
    </MainLayout>
  );
};

export default CuentasCobrarIndex;
