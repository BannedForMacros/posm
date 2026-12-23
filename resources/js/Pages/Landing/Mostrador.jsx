// Lo que dicen los clientes en el mostrador y cómo lo resuelve la caja.
import React, { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Check, Clock, Undo2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Ilustracion } from '@/Components/kit/ilustraciones';
import { Interruptor } from '@/Components/kit/base';
import { soles } from './datos';

const Fila = ({ dibujo, nombre, nota, monto, tachado }) => (
  <div className="flex items-center gap-4 border-b border-slate-200 py-3.5 last:border-0">
    <Ilustracion tipo={dibujo} className="h-12 w-12 shrink-0" />
    <div className="min-w-0 flex-1"><p className="truncate font-semibold text-slate-950">{nombre}</p>{nota && <p className="text-[15px] text-slate-600">{nota}</p>}</div>
    <p className="shrink-0 text-right font-precio text-2xl font-extrabold tracking-tight text-slate-950">{tachado && <span className="mr-2 text-lg font-bold text-slate-500 line-through">{tachado}</span>}{monto}</p>
  </div>
);

const Espera = () => (
  <div className="space-y-3">
    {[['Señora de blusa roja', '3 productos, hace 2 min', 38.4, true], ['Mesa de útiles, 4to grado', '11 productos, hace 9 min', 96.7], ['Juan, vuelve a las 6', '1 producto, hace 25 min', 189]].map(([n, d, m, primero]) => (
      <div key={n} className={cn('flex items-center gap-4 rounded-xl border p-4', primero ? 'border-marca-600 bg-marca-50' : 'border-slate-200')}>
        <Clock className={cn('h-5 w-5 shrink-0', primero ? 'text-marca-700' : 'text-slate-500')} aria-hidden="true" />
        <div className="min-w-0 flex-1"><p className="truncate font-semibold text-slate-950">{n}</p><p className="text-[15px] text-slate-600">{d}</p></div>
        <p className="shrink-0 font-precio text-2xl font-extrabold tracking-tight text-slate-950">{soles(m)}</p>
      </div>
    ))}
  </div>
);

const Credito = () => (
  <div>
    <div className="flex items-end justify-between gap-4"><div><p className="text-xl font-bold text-slate-950">Rosa Medina</p><p className="text-[15px] text-slate-600">Vence el 31 de enero</p></div><p className="font-precio text-5xl font-extrabold leading-none tracking-tight text-slate-950">{soles(142.5)}</p></div>
    <div className="mt-6 h-3 overflow-hidden rounded-full bg-slate-200" role="img" aria-label="Usó 142.50 de un límite de 200 soles"><motion.span initial={{ scaleX: 0 }} animate={{ scaleX: 0.7125 }} transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }} className="block h-full origin-left rounded-full bg-marca-600" /></div>
    <div className="mt-2 flex justify-between text-[15px] text-slate-600"><span>Límite {soles(200)}</span><span>Le quedan {soles(57.5)}</span></div>
    <p className="mt-6 border-t border-slate-200 pt-4 text-slate-700">Si pasa del límite, la caja pide tu autorización antes de vender.</p>
  </div>
);

const Pin = () => {
  const [n, setN] = useState(0);
  return (
    <div className="grid items-center gap-8 sm:grid-cols-[1fr_auto]">
      <div>
        <p className="text-xl font-bold text-slate-950">Descuento de 25 %</p>
        <p className="mt-1 text-slate-600">La cajera puede dar hasta 10 %. Lo demás lo autorizas tú con tu PIN, y queda registrado quién, cuándo y cuánto.</p>
        <p className={cn('mt-5 inline-flex items-center gap-2 font-semibold transition-colors', n >= 4 ? 'text-emerald-700' : 'text-slate-600')}>{n >= 4 ? <><Check className="h-5 w-5" /> Autorizado</> : 'Escribe 4 números de prueba'}</p>
        <div className="mt-3 flex gap-2.5" aria-hidden="true">{[0, 1, 2, 3].map((i) => <span key={i} className={cn('h-4 w-4 rounded-full border-2 transition-colors duration-150', i < n ? 'border-marca-600 bg-marca-600' : 'border-slate-400')} />)}</div>
      </div>
      <div className="grid grid-cols-3 gap-2">{[1, 2, 3, 4, 5, 6, 7, 8, 9].map((x) => <button key={x} type="button" onClick={() => setN((v) => (v >= 4 ? 1 : v + 1))} className="grid h-14 w-14 place-items-center rounded-xl border border-slate-300 text-xl font-semibold text-slate-950 transition-[background-color,transform] duration-100 hover:bg-slate-100 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-marca-500">{x}</button>)}</div>
    </div>
  );
};

const SinStock = () => {
  const [libre, setLibre] = useState(true);
  return (
    <div>
      <Interruptor activo={libre} onCambio={setLibre} etiqueta="Vender sin stock" ayuda="Para negocios que no llevan inventario, o cuando la compra aún no se registra." />
      <div className="mt-6 flex items-center gap-5 rounded-xl border border-slate-200 p-4">
        <Ilustracion tipo="botella" className={cn('h-20 w-20 shrink-0 transition-opacity duration-200', !libre && 'opacity-35 grayscale')} />
        <div className="min-w-0 flex-1"><p className="font-semibold text-slate-950">Gaseosa 1.5 L</p><p className={cn('text-[15px]', libre ? 'text-slate-600' : 'font-medium text-red-700')}>{libre ? 'Se vende igual y el stock queda en −1' : 'Sin stock: no se puede agregar'}</p></div>
        <p className={cn('font-precio text-4xl font-extrabold tracking-tight', libre ? 'text-slate-950' : 'text-slate-500')}>{soles(7.5)}</p>
      </div>
    </div>
  );
};

const SITUACIONES = [
  { dice: 'Ya vuelvo, me olvidé el pan', hace: 'Pones la venta en espera y atiendes al siguiente.', Panel: Espera },
  { dice: '¿Y si me llevo tres?', hace: 'La promoción se aplica sola, sin que la cajera la recuerde.', Panel: () => <div><Fila dibujo="empaque" nombre="Galletas de vainilla" nota="3 unidades, promoción 3x2" monto="S/ 2.40" tachado="3.60" /><Fila dibujo="leche" nombre="Leche entera 1 L" nota="2 unidades" monto="S/ 11.60" /><Fila dibujo="pan" nombre="Pan de molde" nota="1 unidad, 10 % los martes" monto="S/ 7.65" tachado="8.50" /></div> },
  { dice: 'Apúntamelo a mi cuenta', hace: 'Vendes al crédito con límite y fecha, y cobras después por partes.', Panel: Credito },
  { dice: 'Hazme un descuentito', hace: 'La cajera da hasta donde tú decides. El resto pide tu PIN.', Panel: Pin },
  { dice: 'Quiero devolver uno', hace: 'Devuelves solo esa unidad: el dinero y el stock regresan solos.', Panel: () => <div><Fila dibujo="foco" nombre="Foco LED 9 W" nota="Compró 4, devuelve 1" monto="S/ 8.50" /><div className="mt-5 flex items-center gap-3 rounded-xl bg-marca-50 p-4 text-marca-900"><Undo2 className="h-5 w-5 shrink-0" /><p>Entregas {soles(8.5)} en efectivo. El stock sube de 21 a 22.</p></div></div> },
  { dice: '¿No sale en el sistema?', hace: 'Tú eliges si se puede vender aunque el stock diga cero.', Panel: SinStock },
];

const Mostrador = () => {
  const quieto = useReducedMotion();
  const [i, setI] = useState(0);
  const { Panel } = SITUACIONES[i];
  const caja = (
    <motion.div key={i} initial={quieto ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-tarjeta sm:p-8">
      <Panel />
    </motion.div>
  );
  return (
    <section className="bg-lienzo">
      <div className="mx-auto max-w-[1240px] px-5 py-20 sm:px-8 lg:py-28">
        <h2 className="max-w-3xl text-[30px] font-normal leading-[1.12] !tracking-[-0.04em] text-slate-950 sm:text-[44px]">En el mostrador pasa de todo. <strong className="font-bold">La caja no se traba.</strong></h2>
        <div className="mt-12 grid grid-cols-[minmax(0,1fr)] gap-x-14 gap-y-4 lg:grid-cols-[1fr_1.1fr]">
          <ul className="min-w-0">
            {SITUACIONES.map((s, k) => (
              <li key={s.dice} className="border-t border-slate-300 last:border-b">
                <button type="button" aria-expanded={i === k} onClick={() => setI(k)} className={cn('w-full rounded-lg py-4 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-marca-500', i !== k && 'group')}>
                  <span className={cn('block text-2xl font-semibold tracking-tight transition-colors duration-150', i === k ? 'text-marca-700' : 'text-slate-600 group-hover:text-slate-950')}>“{s.dice}”</span>
                  <span className={cn('grid transition-[grid-template-rows,opacity] duration-300 ease-salida', i === k ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0')}><span className="overflow-hidden"><span className="block pt-1.5 text-[17px] text-slate-700">{s.hace}</span></span></span>
                </button>
                {i === k && <div className="pb-5 lg:hidden">{caja}</div>}
              </li>
            ))}
          </ul>
          <div className="hidden min-w-0 lg:block"><div className="sticky top-10">{caja}</div></div>
        </div>
      </div>
    </section>
  );
};
export default Mostrador;
