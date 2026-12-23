// Cifra principal comparada con el periodo anterior, y al lado lo que la explica.
import React from 'react';
import { TrendingDown, TrendingUp } from 'lucide-react';
import { hoy, numero, rangoConArticulo, soles } from '../utils/reportes';

const Comparacion = ({ resumen, anterior, hasta }) => {
  const periodo = rangoConArticulo(anterior.desde, anterior.hasta);
  if (!anterior.neto) return <p className="mt-3 text-slate-300">No hubo ventas en el periodo anterior, {periodo}.</p>;
  const cambio = ((resumen.neto - anterior.neto) / Math.abs(anterior.neto)) * 100;
  const sube = cambio >= 0;
  const Icono = sube ? TrendingUp : TrendingDown;
  return (
    <div className="mt-3 text-slate-300">
      <p>
        {Math.abs(cambio) < 0.05 ? <span className="font-semibold text-white">Igual</span> : (
          <span className={`whitespace-nowrap font-semibold ${sube ? 'text-acento-300' : 'text-red-300'}`}>
            <Icono className="mr-1.5 inline-block h-[18px] w-[18px] align-text-bottom" aria-hidden="true" />{Math.abs(cambio) < 1000 ? `${numero(Math.abs(cambio), 1)} % ${sube ? 'más' : 'menos'}` : sube ? 'Mucho más' : 'Mucho menos'}
          </span>
        )}{' '}que {periodo} <span className="whitespace-nowrap">({soles(anterior.neto)})</span>
      </p>
      {hasta === hoy() && <p className="mt-0.5 text-sm">El día de hoy aún no termina.</p>}
    </div>
  );
};

const Dato = ({ nombre, valor, detalle, antes }) => (
  <div className="min-w-0 bg-white px-5 py-4">
    <dt className="text-sm font-medium text-slate-600">{nombre}</dt>
    <dd>
      <span className="mt-0.5 block break-words text-xl font-bold tracking-tight text-slate-950">{valor}</span>
      {detalle && <span className="block text-sm text-slate-600">{detalle}</span>}
      <span className="block text-sm text-slate-600">Antes <span className="whitespace-nowrap">{antes}</span></span>
    </dd>
  </div>
);

const Resumen = ({ resumen: r, anterior: a, periodo }) => {
  const cuantas = (n, uno, varios) => `${numero(n)} ${n === 1 ? uno : varios}`;
  return (
    <section aria-label="Resumen" className="grid overflow-hidden rounded-tarjeta border border-slate-200/80 shadow-tarjeta xl:grid-cols-[minmax(320px,2fr)_5fr]">
      <div className="flex min-w-0 flex-col justify-center bg-marca-950 p-5 text-white sm:p-6">
        <h2 className="text-base font-medium text-slate-300">Ventas netas</h2>
        <p className="mt-1 whitespace-nowrap font-precio text-[clamp(2.75rem,12vw,3.25rem)] font-bold leading-none tracking-[-0.02em] tabular-nums">{soles(r.neto)}</p>
        <Comparacion resumen={r} anterior={a} hasta={periodo.hasta} />
        {r.devoluciones.monto > 0 && <p className="mt-3 border-t border-white/10 pt-3 text-sm text-slate-300">{soles(r.vendido)} vendidos menos {soles(r.devoluciones.monto)} devueltos.</p>}
      </div>
      <dl className="grid grid-cols-2 gap-px bg-slate-200/80 md:grid-cols-4 [&>:first-child]:md:col-span-2">
        <Dato nombre="Número de ventas" valor={numero(r.ventas)} antes={numero(a.ventas)} />
        <Dato nombre="Ticket promedio" valor={soles(r.ticket)} antes={soles(a.ticket)} />
        <Dato nombre="Vendido al crédito" valor={soles(r.credito.monto)} detalle={cuantas(r.credito.cantidad, 'venta', 'ventas')} antes={soles(a.credito.monto)} />
        <Dato nombre="Descuentos" valor={soles(r.descuentos.monto)} detalle={cuantas(r.descuentos.cantidad, 'venta', 'ventas')} antes={soles(a.descuentos.monto)} />
        <Dato nombre="Devoluciones" valor={soles(r.devoluciones.monto)} detalle={cuantas(r.devoluciones.cantidad, 'devolución', 'devoluciones')} antes={soles(a.devoluciones.monto)} />
        <Dato nombre="Anulaciones" valor={soles(r.anuladas.monto)} detalle={cuantas(r.anuladas.cantidad, 'venta', 'ventas')} antes={soles(a.anuladas.monto)} />
        <div className="col-span-2 grid md:col-span-1"><Dato nombre="Cobranzas" valor={soles(r.cobranzas.monto)} detalle={cuantas(r.cobranzas.cantidad, 'cobro', 'cobros')} antes={soles(a.cobranzas.monto)} /></div>
      </dl>
    </section>
  );
};

export default Resumen;
