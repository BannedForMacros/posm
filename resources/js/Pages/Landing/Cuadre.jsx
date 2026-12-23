// Cierre de caja: la cuenta del turno a un lado y el conteo de billetes al otro. Se puede mover.
import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Minus, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { cifra, soles } from './datos';

const TURNO = [
  { hora: '8:00', texto: 'Abres la caja y cuentas el fondo', monto: 100 },
  { hora: '8:00 a 20:00', texto: 'Entra el efectivo de tus ventas', monto: 684.5 },
  { hora: '15:40', texto: 'Sacas efectivo para pagar a un proveedor', monto: -120 },
];
const DEBE = 664.5;
const INICIAL = [[100, 3], [50, 4], [20, 6], [10, 3], [5, 2], [2, 1], [1, 2], [0.5, 1]];

const Cuadre = () => {
  const [conteo, setConteo] = useState(INICIAL);
  const contado = conteo.reduce((s, [v, c]) => s + v * c, 0);
  const dif = Math.round((contado - DEBE) * 100) / 100;
  const mover = (i, d) => setConteo((l) => l.map(([v, c], j) => (j === i ? [v, Math.max(0, Math.min(99, c + d))] : [v, c])));
  const boton = 'grid h-10 w-10 place-items-center rounded-lg text-slate-300 transition-colors duration-150 hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-marca-300';

  return (
    <section className="bg-tinta-950 text-white">
      <div className="mx-auto max-w-[1240px] px-5 py-20 sm:px-8 lg:py-28">
        <h2 className="max-w-3xl text-[30px] font-normal leading-[1.12] !tracking-[-0.04em] sm:text-[44px]">Al cerrar sabes si falta, <strong className="font-bold">y cuánto.</strong></h2>
        <p className="mt-4 max-w-2xl text-lg text-slate-300">Cada sol que entra o sale de la caja queda anotado. La cajera cuenta los billetes y el sistema compara.</p>
        <div className="mt-12 grid gap-x-16 gap-y-12 lg:grid-cols-[1fr_1.05fr]">
          <div>
            <ol>
              {TURNO.map((t) => (
                <li key={t.texto} className="flex items-baseline justify-between gap-6 border-t border-white/15 py-5">
                  <span className="min-w-0"><span className="block text-lg font-medium">{t.texto}</span><span className="text-[15px] tabular-nums text-slate-400">{t.hora}</span></span>
                  <span className="shrink-0 font-precio text-4xl font-extrabold tracking-tight">{t.monto < 0 ? '−' : '+'}{cifra(Math.abs(t.monto))}</span>
                </li>
              ))}
            </ol>
            <p className="flex items-baseline justify-between gap-6 border-t-2 border-white pt-5"><span className="text-lg font-semibold">Debe haber en caja</span><span className="whitespace-nowrap font-precio text-5xl font-extrabold tracking-tight sm:text-6xl">{cifra(DEBE)}</span></p>
          </div>

          <div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="Conteo de billetes y monedas de ejemplo">
              {conteo.map(([v, c], i) => (
                <div key={v} className="rounded-xl bg-white/[0.07] p-3">
                  <p className="font-precio text-[26px] font-extrabold leading-none"><span className="mr-0.5 text-base text-slate-400">S/</span>{v < 1 ? '0.50' : v}</p>
                  <div className="-mx-1.5 mt-2 flex items-center justify-between">
                    <button type="button" className={boton} aria-label={`Quitar uno de ${soles(v)}`} onClick={() => mover(i, -1)}><Minus className="h-4 w-4" /></button>
                    <span className="text-lg font-semibold tabular-nums">{c}</span>
                    <button type="button" className={boton} aria-label={`Agregar uno de ${soles(v)}`} onClick={() => mover(i, 1)}><Plus className="h-4 w-4" /></button>
                  </div>
                </div>
              ))}
            </div>
            <motion.div animate={{ backgroundColor: dif === 0 ? '#1652a8' : dif < 0 ? '#b91c1c' : '#b45309' }} transition={{ duration: 0.25 }} className="mt-3 flex flex-wrap items-end justify-between gap-x-8 gap-y-2 rounded-xl px-5 py-5" aria-live="polite">
              <span><span className="block text-[15px] text-white/90">Contaste {soles(contado)}</span><span className="block text-3xl font-bold tracking-tight">{dif === 0 ? 'Caja cuadrada' : dif < 0 ? 'Falta dinero' : 'Sobra dinero'}</span></span>
              <span className={cn('font-precio text-5xl font-extrabold leading-none tracking-tight')}>{dif === 0 ? '0.00' : cifra(Math.abs(dif))}</span>
            </motion.div>
            <p className="mt-3 text-[15px] text-slate-400">Quita un billete y mira qué pasa.</p>
          </div>
        </div>
      </div>
    </section>
  );
};
export default Cuadre;
