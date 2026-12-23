// Lo de este momento: lo vendido hoy contra el mismo día de la semana pasada, y las cajas.
import React from 'react';
import { Link } from '@inertiajs/react';
import { ArrowRight, ScanBarcode, TrendingUp, Wallet } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Boton, Tarjeta, foco } from '@/Components/kit';
import { cuando } from '@/Pages/Caja/utils/caja';
import Barras from '@/Pages/Reportes/components/Barras';
import { DIAS, diaSemana, fechaCorta, hora as horaCorta, numero, soles } from '@/Pages/Reportes/utils/reportes';
import { Contador } from './Piezas';

const ventas = (n) => `${numero(n)} ${n === 1 ? 'venta' : 'ventas'}`;

/** Las horas de los dos días en una sola línea de tiempo; de 9 a 20 como mínimo, para que no salga una barra gorda. */
const porHoras = (hoy, antes) => {
  const con = (l) => l.filter((h) => h.hora !== null);
  const [a, b] = [con(hoy), con(antes)];
  const horas = [...a, ...b].map((h) => h.hora);
  const [desde, hasta] = [Math.min(9, ...horas), Math.max(20, ...horas)];
  const valor = (l, h) => l.find((x) => x.hora === h)?.neto ?? 0;
  return Array.from({ length: hasta - desde + 1 }, (_, i) => desde + i)
    .map((h) => ({ nombre: horaCorta(h), detalle: `De ${horaCorta(h)} a ${horaCorta((h + 1) % 24)}`, valor: valor(a, h), antes: valor(b, h) }));
};

/** Se compara contra el día completo de la semana pasada: es una meta, no un "vas perdiendo" a las 9 de la mañana. */
const Meta = ({ hoy, antes }) => {
  const dia = `${DIAS[diaSemana(antes.fecha)].toLowerCase()} ${fechaCorta(antes.fecha)}`;
  if (!(antes.neto > 0)) return <p className="text-slate-300">El {dia} no hubo ventas para comparar.</p>;
  const parte = (hoy.neto / antes.neto) * 100;
  const falta = antes.neto - hoy.neto;
  return (
    <div>
      <div className="h-2 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
        <div className={cn('h-full rounded-full', falta <= 0 ? 'bg-acento-500' : 'bg-marca-300')} style={{ width: `${Math.max(0, Math.min(100, parte))}%` }} />
      </div>
      <p className="mt-2.5 text-slate-300">
        {falta <= 0 ? (
          <><span className="whitespace-nowrap font-semibold text-acento-300"><TrendingUp className="mr-1.5 inline h-[18px] w-[18px] align-text-bottom" aria-hidden="true" />{soles(-falta)} más</span> que todo el {dia} ({soles(antes.neto)})</>
        ) : (
          <>Te {falta === 1 ? 'falta' : 'faltan'} <span className="whitespace-nowrap font-semibold text-white">{soles(falta)}</span> para igualar todo el {dia} ({soles(antes.neto)})</>
        )}
      </p>
    </div>
  );
};

export const Hoy = ({ hoy }) => {
  const antes = hoy.semana_pasada;
  const diaPasado = `${DIAS[diaSemana(antes.fecha)]} pasado`;
  return (
    <section aria-label="Ventas de hoy" className="grid min-w-0 gap-x-10 gap-y-7 rounded-tarjeta bg-tinta-950 p-5 text-white shadow-tarjeta sm:p-7 lg:grid-cols-[minmax(290px,auto)_minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col justify-between gap-6 lg:max-w-[340px]">
        <div>
          <h2 className="text-base font-medium text-slate-300">Vendido hoy</h2>
          <p className="mt-1 whitespace-nowrap font-precio text-[clamp(3rem,13vw,4.25rem)] font-bold leading-none tracking-[-0.02em] tabular-nums"><Contador valor={hoy.neto} formato={soles} /></p>
          <p className="mt-3 text-base text-slate-300">
            {hoy.ventas > 0
              ? <><span className="font-semibold text-white">{ventas(hoy.ventas)}</span>, {soles(hoy.ticket)} en promedio</>
              : 'Aún no hay ventas hoy.'}
          </p>
        </div>
        <Meta hoy={hoy} antes={antes} />
      </div>
      <div className="flex min-w-0 flex-col">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm text-slate-300">
          <h3 className="font-medium text-white">Hora por hora</h3>
          <p className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-[3px] bg-acento-500" aria-hidden="true" /> Hoy</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-[3px] bg-marca-300/60" aria-hidden="true" /> {diaPasado}</span>
          </p>
        </div>
        <Barras oscuro nombreAntes={diaPasado} puntos={porHoras(hoy.horas, antes.horas)} className="min-h-[190px] flex-1"
          descripcion={`Ventas de hoy por hora: ${hoy.horas.filter((h) => h.neto).map((h) => `${h.hora === null ? 'sin hora' : horaCorta(h.hora)}, ${soles(h.neto)}`).join('; ') || 'ninguna todavía'}.`} />
      </div>
    </section>
  );
};

export const CajasAhora = ({ cajas }) => {
  const abiertas = cajas.filter((c) => c.cajero);
  return (
    <Tarjeta titulo="Cajas ahora" detalle={abiertas.length ? `${abiertas.length} de ${cajas.length} ${abiertas.length === 1 ? 'abierta' : 'abiertas'}` : 'Ninguna abierta'}
      sinRelleno className="flex flex-col [&>div]:flex [&>div]:flex-1 [&>div]:flex-col">
      <ul className="flex-1 divide-y divide-slate-100 border-t border-slate-100">
        {cajas.slice(0, 5).map((c, i) => (
          <li key={c.id ?? `sin-${i}`} className="flex items-start gap-3 px-5 py-3.5">
            <span className={cn('mt-[7px] h-2.5 w-2.5 shrink-0 rounded-full', c.cajero ? 'bg-acento-500' : 'bg-slate-300')} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="flex justify-between gap-3">
                <span className="min-w-0 break-words font-semibold text-slate-950">{c.nombre}</span>
                {c.vendido !== null && <span className="whitespace-nowrap font-semibold tabular-nums text-slate-950">{soles(c.vendido)}</span>}
              </p>
              {c.cajero ? (
                <>
                  <p className="flex justify-between gap-3 text-sm text-slate-600"><span className="min-w-0 break-words">{c.cajero}</span><span className="whitespace-nowrap tabular-nums">{ventas(c.ventas)}</span></p>
                  <p className="text-sm text-slate-600">Abierta {cuando(c.abierta_desde)}</p>
                  {c.efectivo !== null && <p className="mt-2 flex justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">Efectivo en la caja<span className="whitespace-nowrap font-semibold tabular-nums text-slate-950">{soles(c.efectivo)}</span></p>}
                </>
              ) : <p className="text-sm text-slate-600">Libre</p>}
            </div>
          </li>
        ))}
      </ul>
      <div className="grid grid-cols-2 gap-2 border-t border-slate-100 p-3">
        <Boton href="/caja" icono={Wallet}>Ir a Caja</Boton>
        <Boton href="/pos" variante="cobrar" icono={ScanBarcode}>Vender</Boton>
      </div>
    </Tarjeta>
  );
};

export const EnlaceTarjeta = ({ href, children }) => (
  <Link href={href} className={cn('-mr-2 inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-marca-700 hover:bg-marca-50', foco)}>{children}<ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
);
