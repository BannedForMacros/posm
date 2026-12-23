// Punto de venta de demostración: se toca, suma, aplica el 3x2 y cobra. El carrito va a la izquierda,
// igual que en el sistema.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Minus, Plus, Search, ShoppingCart } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Ilustracion } from '@/Components/kit/ilustraciones';
import { GIROS, cifra, rebaja, soles } from './datos';

const foco = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-marca-500 focus-visible:ring-offset-2';
const suave = [0.22, 1, 0.36, 1];

const Etiqueta = ({ producto: p, cantidad, onTocar, className }) => (
  <button type="button" onClick={() => onTocar(p)} aria-label={`Agregar ${p.nombre}, ${soles(p.precio)}`}
    className={cn('group relative flex min-w-0 flex-col overflow-hidden rounded-xl border bg-white text-left transition-[border-color,transform,box-shadow] duration-150 ease-out hover:border-marca-500 hover:shadow-[0_10px_24px_-14px_rgb(15_24_48/0.45)] active:scale-[0.96]', cantidad ? 'border-marca-600' : 'border-slate-200', foco, className)}>
    <span className="flex h-[88px] items-center justify-center bg-slate-100/80 lg:h-[104px]"><Ilustracion tipo={p.dibujo} className="h-16 w-16 transition-transform duration-300 ease-salida group-hover:-translate-y-1 lg:h-[76px] lg:w-[76px]" /></span>
    <span className="line-clamp-2 min-h-[44px] px-2.5 pt-2 text-sm font-medium leading-tight text-slate-800">{p.nombre}</span>
    <span className={cn('mx-2.5 mb-2.5 mt-1.5 flex items-baseline justify-between font-precio text-[26px] font-extrabold leading-none tracking-tight', cantidad ? 'text-marca-700' : 'text-slate-950')}>
      <span><span className="mr-0.5 text-[15px] font-bold">S/</span>{cifra(p.precio)}</span>
      {p.promo && <span className="self-center rounded-md bg-marca-600 px-1.5 py-1 text-[15px] leading-none text-white">3x2</span>}
    </span>
    {cantidad > 0 && <motion.span key={cantidad} initial={{ scale: 0.6 }} animate={{ scale: 1 }} transition={{ duration: 0.2, ease: suave }} className="absolute right-2 top-2 grid h-7 min-w-7 place-items-center rounded-full bg-marca-600 px-1.5 text-sm font-bold tabular-nums text-white">{cantidad}</motion.span>}
  </button>
);

export const Barras = ({ className }) => (
  <svg viewBox="0 0 120 28" preserveAspectRatio="none" className={className} aria-hidden="true">
    {[0, 3, 8, 10, 15, 21, 23, 28, 34, 36, 41, 45, 50, 52, 58, 63, 65, 70, 76, 79, 84, 86, 92, 97, 99, 104, 110, 113, 118].map((x, i) => <rect key={x} x={x} width={i % 3 === 0 ? 2.6 : 1.3} height="28" fill="#0a1428" />)}
  </svg>
);

const Ticket = ({ venta, onNueva }) => {
  const quieto = useReducedMotion();
  return (
    <div className="flex min-h-0 flex-1 flex-col bg-slate-200/70 px-5">
      <div className="mx-[-6px] h-3 shrink-0 rounded-b-md bg-tinta-950" aria-hidden="true" />
      <div className="min-h-0 flex-1 overflow-hidden">
        {/* El papel sale por pasos, como en una ticketera. */}
        <motion.div initial={quieto ? false : { y: '-100%' }} animate={{ y: 0 }} transition={{ duration: 1.1, ease: (t) => Math.ceil(t * 13) / 13 }} className="papel-dentado bg-white px-4 pb-6 pt-4 text-sm text-slate-900">
          <p className="text-center text-base font-bold">{venta.tienda}</p>
          <p className="text-center text-slate-600">Ticket T001-{String(venta.numero).padStart(6, '0')}</p>
          <ul className="mt-3 space-y-1.5 border-y border-dashed border-slate-400 py-3">
            {venta.lineas.slice(0, 5).map((l) => (
              <li key={l.p.id} className="flex justify-between gap-3 tabular-nums"><span className="min-w-0 truncate">{l.c} {l.p.nombre}</span><span>{cifra(l.p.precio * l.c)}</span></li>
            ))}
            {venta.lineas.length > 5 && <li className="text-slate-600">y {venta.lineas.length - 5} productos más</li>}
            {venta.descuento > 0 && <li className="flex justify-between gap-3 font-medium tabular-nums"><span>Promoción 3x2</span><span>−{cifra(venta.descuento)}</span></li>}
          </ul>
          <p className="mt-2.5 flex items-baseline justify-between"><span className="font-bold">Total</span><span className="font-precio text-3xl font-extrabold tracking-tight">{soles(venta.total)}</span></p>
          <Barras className="mt-3 h-8 w-full" />
        </motion.div>
      </div>
      <div className="shrink-0 py-4">
        <button type="button" onClick={onNueva} className={cn('min-h-[52px] w-full rounded-xl bg-tinta-900 text-base font-semibold text-white transition-colors duration-150 hover:bg-tinta-700', foco)}>Atender al siguiente</button>
      </div>
    </div>
  );
};

const CajaDemo = () => {
  const quieto = useReducedMotion();
  const [giro, setGiro] = useState(GIROS[0]);
  const [cantidades, setCantidades] = useState(new Map([[1, 1], [2, 2]]));
  const [venta, setVenta] = useState(null);
  const [busqueda, setBusqueda] = useState('');
  const [numero, setNumero] = useState(1284);
  const tocado = useRef(false);

  // Una sola vez, si nadie ha tocado nada: entra la tercera galleta y el 3x2 se aplica solo.
  useEffect(() => {
    if (quieto) return undefined;
    const t = setTimeout(() => { if (!tocado.current) setCantidades((m) => new Map(m).set(2, 3)); }, 1700);
    return () => clearTimeout(t);
  }, [quieto]);

  const lineas = useMemo(() => [...cantidades].map(([id, c]) => ({ p: giro.productos.find((x) => x.id === id), c })).filter((l) => l.p), [cantidades, giro]);
  const descuento = lineas.reduce((s, l) => s + rebaja(l.p, l.c), 0);
  const total = lineas.reduce((s, l) => s + l.p.precio * l.c, 0) - descuento;
  const visibles = giro.productos.filter((p) => p.nombre.toLowerCase().includes(busqueda.trim().toLowerCase()));

  const mover = (p, delta) => {
    tocado.current = true;
    if (venta) setVenta(null);
    setCantidades((m) => {
      const n = venta ? new Map() : new Map(m);
      const c = Math.min(99, (n.get(p.id) ?? 0) + delta);
      if (c > 0) n.set(p.id, c); else n.delete(p.id);
      return n;
    });
  };
  const cambiarGiro = (g) => { tocado.current = true; setGiro(g); setVenta(null); setBusqueda(''); setCantidades(new Map([[g.productos[0].id, 1], [g.productos[1].id, 3]])); };
  const cobrar = () => { tocado.current = true; setVenta({ lineas, descuento, total, numero, tienda: giro.tienda }); setNumero((n) => n + 1); };
  const nueva = () => { setVenta(null); setCantidades(new Map()); };

  return (
    <div id="demo" className="scroll-mt-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <p className="text-base font-medium text-white">Esta caja funciona. Toca un producto y cobra.</p>
        <div role="radiogroup" aria-label="Tipo de negocio" className="sin-barra -mx-5 flex max-w-[100vw] gap-1.5 overflow-x-auto px-5 sm:mx-0 sm:px-0">
          {GIROS.map((g) => (
            <button key={g.id} type="button" role="radio" aria-checked={giro.id === g.id} onClick={() => cambiarGiro(g)}
              className={cn('min-h-[42px] shrink-0 rounded-control px-4 text-[15px] font-semibold transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-white', giro.id === g.id ? 'bg-white text-marca-700' : 'bg-white/10 text-white hover:bg-white/20')}>{g.nombre}</button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl bg-white shadow-[0_40px_80px_-32px_rgb(10_16_34/0.7)]">
        <div className="flex h-14 items-center justify-between bg-tinta-950 px-5 text-white">
          <span className="truncate text-[15px] font-semibold">{giro.tienda}</span>
          <span className="flex shrink-0 items-center gap-2 text-sm text-slate-300"><span className="h-2 w-2 rounded-full bg-acento-500" />Caja 1 abierta</span>
        </div>
        <div className="flex flex-col-reverse lg:h-[520px] lg:flex-row">
          <div className="flex h-[400px] min-h-0 flex-col border-slate-200 lg:h-auto lg:w-[370px] lg:shrink-0 lg:border-r">
            {venta ? <Ticket key={venta.numero} venta={venta} onNueva={nueva} /> : (
              <>
                <ul className="barra-fina min-h-0 flex-1 overflow-y-auto px-4" aria-label="Venta de ejemplo">
                  <AnimatePresence initial={false}>
                    {lineas.map(({ p, c }) => {
                      const menos = rebaja(p, c);
                      return (
                        <motion.li key={p.id} initial={quieto ? false : { opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, transition: { duration: 0.1 } }} transition={{ duration: 0.25, ease: suave }} className="flex items-center gap-3 border-b border-slate-100 py-3">
                          <Ilustracion tipo={p.dibujo} className="h-10 w-10 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[15px] font-semibold text-slate-950">{p.nombre}</p>
                            <p className="text-sm tabular-nums text-slate-600">{soles(p.precio * c - menos)}{menos > 0 && <span className="ml-1.5 font-semibold text-marca-700">3x2, ahorra {cifra(menos)}</span>}</p>
                          </div>
                          <div className="flex shrink-0 items-center">
                            <button type="button" aria-label={`Quitar uno de ${p.nombre}`} onClick={() => mover(p, -1)} className={cn('grid h-9 w-9 place-items-center rounded-lg border border-slate-300 text-slate-800 hover:bg-slate-100', foco)}><Minus className="h-4 w-4" /></button>
                            <span className="w-8 text-center font-semibold tabular-nums text-slate-950">{c}</span>
                            <button type="button" aria-label={`Agregar uno de ${p.nombre}`} onClick={() => mover(p, 1)} className={cn('grid h-9 w-9 place-items-center rounded-lg border border-slate-300 text-slate-800 hover:bg-slate-100', foco)}><Plus className="h-4 w-4" /></button>
                          </div>
                        </motion.li>
                      );
                    })}
                  </AnimatePresence>
                  {!lineas.length && <li className="flex h-full min-h-[200px] flex-col items-center justify-center gap-2 text-center"><ShoppingCart className="h-9 w-9 text-slate-400" strokeWidth={1.6} /><span className="font-semibold text-slate-950">Venta vacía</span><span className="text-sm text-slate-600">Toca un producto para empezar.</span></li>}
                </ul>
                <div className="shrink-0 border-t border-slate-200 p-4">
                  <p className="flex items-end justify-between"><span className="pb-1 text-base font-semibold text-slate-700">Total</span><span className="font-precio text-[52px] font-extrabold leading-none tracking-tight text-slate-950" aria-live="polite"><span className="mr-1 text-2xl">S/</span>{cifra(total)}</span></p>
                  <button type="button" onClick={cobrar} disabled={!lineas.length} className={cn('mt-3 min-h-[60px] w-full rounded-xl bg-acento-500 text-xl font-bold text-tinta-950 transition-[background-color,transform] duration-150 hover:bg-acento-400 active:scale-[0.985] disabled:bg-slate-200 disabled:text-slate-500', foco)}>Cobrar</button>
                </div>
              </>
            )}
          </div>
          <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-lienzo p-4 lg:p-5">
            <div className="relative mb-4">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" aria-hidden="true" />
              <input type="text" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Busca o escanea un producto" aria-label="Buscar en la demostración" className="h-12 w-full rounded-xl border border-slate-300 bg-white pl-11 pr-4 text-base text-slate-950 placeholder:text-slate-500 focus:border-marca-500 focus:outline-none focus:ring-[3px] focus:ring-marca-500/20" />
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:gap-3">
              {/* En el celular bastan cuatro: así el total y Cobrar quedan cerca. */}
              {visibles.map((p, i) => <Etiqueta key={p.id} className={i > 3 && 'hidden sm:flex'} producto={p} cantidad={venta ? 0 : cantidades.get(p.id) ?? 0} onTocar={(x) => mover(x, 1)} />)}
            </div>
            {!visibles.length && <p className="py-14 text-center text-slate-600">Ningún producto de ejemplo coincide con “{busqueda}”.</p>}
          </div>
        </div>
      </div>
      <p className="mt-3 text-sm text-marca-100">Demostración con productos y precios de ejemplo.</p>
    </div>
  );
};
export default CajaDemo;
