// Cifra principal comparada con el periodo anterior, y al lado lo que la explica.
import React from 'react';
import { TrendingDown, TrendingUp } from 'lucide-react';
import { hoy, numero, rangoConArticulo, soles } from '../utils/reportes';

const Comparacion = ({ resumen, anterior, hasta }) => {
  const periodo = rangoConArticulo(anterior.desde, anterior.hasta);
  if (!anterior.neto) return <p className="mt-2 text-base text-slate-600">No hubo ventas en el periodo anterior, {periodo}.</p>;
  const cambio = ((resumen.neto - anterior.neto) / Math.abs(anterior.neto)) * 100;
  const sube = cambio >= 0;
  const Icono = sube ? TrendingUp : TrendingDown;
  return (
    <div className="mt-2 text-base text-slate-600">
      <p>
        {Math.abs(cambio) < 0.05 ? <span className="font-semibold text-slate-950">Igual</span> : (
          <span className={`whitespace-nowrap font-semibold ${sube ? 'text-green-700' : 'text-red-700'}`}>
            <Icono className="mr-1.5 inline-block h-5 w-5 align-text-bottom" aria-hidden="true" />{Math.abs(cambio) < 1000 ? `${numero(Math.abs(cambio), 1)} % ${sube ? 'más' : 'menos'}` : sube ? 'Mucho más' : 'Mucho menos'}
          </span>
        )}{' '}que {periodo}, <span className="whitespace-nowrap">con {soles(anterior.neto)}</span>
      </p>
      {hasta === hoy() && <p className="text-[15px]">El día de hoy aún no termina.</p>}
    </div>
  );
};

const Dato = ({ nombre, valor, detalle, antes }) => (
  <div className="min-w-0">
    <dt className="text-[15px] text-slate-600">{nombre}</dt>
    <dd>
      <span className="block break-words text-xl font-semibold text-slate-950">{valor}</span>
      {detalle && <span className="block text-[15px] text-slate-600">{detalle}</span>}
      <span className="block text-[15px] text-slate-600">Antes <span className="whitespace-nowrap">{antes}</span></span>
    </dd>
  </div>
);

const Resumen = ({ resumen: r, anterior: a, periodo }) => {
  const cuantas = (n, uno, varios) => `${numero(n)} ${n === 1 ? uno : varios}`;
  return (
    <section aria-label="Resumen" className="grid gap-6 rounded-xl bg-white p-4 shadow-sm sm:p-6 min-[1400px]:grid-cols-[minmax(320px,2fr)_5fr] min-[1400px]:gap-10">
      <div>
        <h2 className="text-base font-medium text-slate-600">Ventas netas</h2>
        <p className="mt-1 break-words text-4xl font-bold tracking-tight text-slate-950 2xl:text-5xl">{soles(r.neto)}</p>
        <Comparacion resumen={r} anterior={a} hasta={periodo.hasta} />
        {r.devoluciones.monto > 0 && <p className="mt-3 text-[15px] text-slate-600">{soles(r.vendido)} vendidos menos {soles(r.devoluciones.monto)} devueltos.</p>}
      </div>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-5 border-t border-slate-200 pt-5 md:grid-cols-4 min-[1400px]:border-l min-[1400px]:border-t-0 min-[1400px]:pl-10 min-[1400px]:pt-0">
        <Dato nombre="Número de ventas" valor={numero(r.ventas)} antes={numero(a.ventas)} />
        <Dato nombre="Ticket promedio" valor={soles(r.ticket)} antes={soles(a.ticket)} />
        <Dato nombre="Descuentos" valor={soles(r.descuentos.monto)} detalle={cuantas(r.descuentos.cantidad, 'venta', 'ventas')} antes={soles(a.descuentos.monto)} />
        <Dato nombre="Devoluciones" valor={soles(r.devoluciones.monto)} detalle={cuantas(r.devoluciones.cantidad, 'devolución', 'devoluciones')} antes={soles(a.devoluciones.monto)} />
        <Dato nombre="Anulaciones" valor={soles(r.anuladas.monto)} detalle={cuantas(r.anuladas.cantidad, 'venta', 'ventas')} antes={soles(a.anuladas.monto)} />
        <Dato nombre="Vendido al crédito" valor={soles(r.credito.monto)} detalle={cuantas(r.credito.cantidad, 'venta', 'ventas')} antes={soles(a.credito.monto)} />
        <Dato nombre="Cobranzas" valor={soles(r.cobranzas.monto)} detalle={cuantas(r.cobranzas.cantidad, 'cobro', 'cobros')} antes={soles(a.cobranzas.monto)} />
      </dl>
    </section>
  );
};

export default Resumen;
