// Inicio para quien cobra con cierre a ciegas: su turno, vender y lo que hace todos los días. Ningún monto.
import React, { useCallback, useEffect, useState } from 'react';
import { Link, usePage } from '@inertiajs/react';
import { ChevronRight, HandCoins, History, ReceiptText, ScanBarcode, UserRound, Wallet } from 'lucide-react';
import { cn } from '@/lib/utils';
import { AvisoError, Boton, Entrada, Esqueleto, Insignia, Tarjeta, Vacio, claseTarjeta, foco } from '@/Components/kit';
import { cuando, hace, pedir, tramo } from '@/Pages/Caja/utils/caja';
import { DIAS, diaSemana, fechaCorta, hoy } from '@/Pages/Reportes/utils/reportes';

const TAREAS = [
  { href: '/ventas', nombre: 'Buscar una venta', detalle: 'Reimprimir, anular o devolver', icono: ReceiptText },
  { href: '/clientes', nombre: 'Clientes', detalle: 'Buscar o registrar', icono: UserRound },
  { href: '/cuentas-cobrar', nombre: 'Cobrar una deuda', detalle: 'Ventas al crédito pendientes', icono: HandCoins },
];

const Dato = ({ nombre, valor }) => (
  <div className="min-w-0">
    <dd className="font-precio text-4xl font-bold leading-none tabular-nums text-white">{valor}</dd>
    <dt className="mt-1.5 text-sm text-slate-300">{nombre}</dt>
  </div>
);

const InicioCaja = () => {
  const { auth } = usePage().props;
  const [caja, setCaja] = useState({ turno: null, cajas: [], error: null, cargando: true });
  const [turnos, setTurnos] = useState(null);

  const cargar = useCallback(async () => {
    setCaja((c) => ({ ...c, cargando: true, error: null }));
    const [r, historial] = await Promise.all([pedir('/api/caja/turno-actual'), pedir('/api/caja/turnos')]);
    setCaja({ turno: r.ok ? r.data.turno : null, cajas: r.ok ? r.data.cajas ?? [] : [], error: r.ok ? null : r.mensaje, cargando: false });
    setTurnos(historial.ok ? historial.data.filter((t) => t.es_mio && t.estado === 'cerrado').slice(0, 5) : []);
  }, []);
  useEffect(() => { cargar(); }, [cargar]);

  const { turno, cajas, cargando, error } = caja;
  const libres = cajas.filter((c) => !c.ocupada_por);
  const fecha = hoy();

  return (
    <Entrada className="space-y-5">
      <section className="grid gap-7 rounded-tarjeta bg-tinta-950 p-5 text-white shadow-tarjeta sm:p-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        <div className="min-w-0">
          <p className="text-slate-300">{DIAS[diaSemana(fecha)]} {fechaCorta(fecha)}</p>
          <h1 className="mt-1 break-words text-[clamp(2rem,6vw,2.75rem)] font-bold leading-tight tracking-[-0.02em]">Hola, {auth.user.name.split(' ')[0]}</h1>
          {cargando ? <div className="mt-3 h-6 w-64 rounded bg-white/10 motion-safe:animate-pulse" role="status" aria-label="Cargando tu turno" /> : !error && (
            <p className="mt-2 text-base text-slate-300">
              {turno
                ? <><span className="font-semibold text-acento-300">Tu turno está abierto</span> en {turno.caja?.nombre ?? 'tu caja'}, desde {cuando(turno.abierto_en)}</>
                : libres.length || !cajas.length ? 'Aún no abres tu caja. Ábrela para empezar a vender.' : 'Todas las cajas están abiertas. Para empezar, primero debe cerrarse una.'}
            </p>
          )}
          <AvisoError className="mt-4" onReintentar={cargar}>{error}</AvisoError>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Boton href={turno || error ? '/pos' : '/caja'} variante={turno || error || cargando ? 'cobrar' : 'primario'} tamano="lg" icono={turno || error || cargando ? ScanBarcode : Wallet}
              className={cn('min-h-[60px] text-lg sm:min-w-[230px]', cargando && 'pointer-events-none opacity-60')} aria-disabled={cargando}>
              {turno || error || cargando ? 'Empezar a vender' : 'Abrir mi caja'}
            </Boton>
            {(turno || error) && <Boton href="/caja" tamano="lg" icono={Wallet} className="min-h-[60px] border-transparent text-lg sm:min-w-[170px]">Mi turno</Boton>}
          </div>
        </div>
        {turno && (
          <dl className="flex flex-wrap gap-x-10 gap-y-5 border-t border-white/10 pt-6 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
            <Dato nombre={turno.resumen?.ventas === 1 ? 'venta en tu turno' : 'ventas en tu turno'} valor={turno.resumen?.ventas ?? 0} />
            <Dato nombre="con la caja abierta" valor={hace(turno.abierto_en)} />
          </dl>
        )}
      </section>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <nav aria-label="Otras tareas" className="grid content-start gap-3">
          {TAREAS.map(({ href, nombre, detalle, icono: Icono }) => (
            <Link key={href} href={href} className={cn(claseTarjeta, 'group flex min-h-[84px] items-center gap-4 px-5 py-4 transition-[border-color,transform] duration-150 hover:border-marca-300 motion-safe:active:scale-[0.99]', foco)}>
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-marca-50 text-marca-700"><Icono className="h-6 w-6" aria-hidden="true" /></span>
              <span className="min-w-0 flex-1"><span className="block text-[17px] font-semibold text-slate-950">{nombre}</span><span className="block text-slate-600">{detalle}</span></span>
              <ChevronRight className="h-5 w-5 text-slate-500 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
          ))}
        </nav>
        <Tarjeta titulo="Tus últimos turnos" sinRelleno>
          {!turnos ? <div className="space-y-3 border-t border-slate-100 p-5" role="status" aria-label="Cargando tus turnos">{[0, 1, 2].map((i) => <Esqueleto key={i} className="h-10" />)}</div>
            : turnos.length === 0 ? <Vacio icono={History} titulo="Aún no cierras ningún turno" detalle="Aquí verás cada vez que cierres tu caja." className="py-9" /> : (
              <ul className="divide-y divide-slate-100 border-t border-slate-100">
                {turnos.map((t) => {
                  const [dia, horas] = tramo(t.abierto_en, t.cerrado_en);
                  const n = t.resumen?.ventas ?? 0;
                  return (
                    <li key={t.id} className="flex items-center justify-between gap-4 px-5 py-3">
                      <div className="min-w-0"><p className="font-medium text-slate-950">{dia}</p><p className="text-sm text-slate-600">{t.caja?.nombre ?? 'Caja'}, {horas}</p></div>
                      <Insignia tono="neutro" punto={false}>{n} {n === 1 ? 'venta' : 'ventas'}</Insignia>
                    </li>
                  );
                })}
              </ul>
            )}
        </Tarjeta>
      </div>
      <p className="text-sm text-slate-600">Las cifras de venta las ve quien administra la empresa.</p>
    </Entrada>
  );
};

export default InicioCaja;
