// El producto en miniatura: una góndola con etiquetas de precio y la ticketera. Se toca un producto y sale en el ticket.
// `enEspera`: la tienda todavía sin nada, para la cuenta que aún no pertenece a una empresa.
import React, { useEffect, useRef, useState } from 'react';
import { motion, useAnimationControls, useReducedMotion } from 'framer-motion';
import { DataBusiness, Ilustracion, foco } from '@/Components/kit';
import { cn } from '@/lib/utils';

// Artículos de ejemplo, de varios rubros. Precios en céntimos para sumar sin decimales flotantes. `suelo`: dónde
// termina el dibujo dentro de su cuadro de 64, para que todos se apoyen en la repisa.
const GONDOLA = [
  { id: 'gaseosa', nombre: 'Gaseosa 1.5 L', dibujo: 'botella', suelo: 59, precio: 750 },
  { id: 'martillo', nombre: 'Martillo', dibujo: 'martillo', suelo: 57, precio: 2490 },
  { id: 'cuaderno', nombre: 'Cuaderno A4', dibujo: 'cuaderno', suelo: 56, precio: 690 },
  { id: 'polo', nombre: 'Polo azul', dibujo: 'polo', suelo: 56, precio: 3500 },
  { id: 'jabon', nombre: 'Jabón', dibujo: 'jabon', suelo: 50, precio: 320 },
];
const PRIMERA_VENTA = ['gaseosa', 'cuaderno', 'polo'];
const soles = (centimos) => (centimos / 100).toFixed(2);
/** Con cuánto pagaría alguien en efectivo: el billete siguiente. */
const efectivo = (total) => Math.ceil(total / (total > 10000 ? 5000 : 1000)) * (total > 10000 ? 5000 : 1000);

const CodigoBarras = ({ className }) => (
  <svg viewBox="0 0 120 24" preserveAspectRatio="none" className={className} aria-hidden="true">
    {[0, 4, 7, 12, 14, 19, 24, 26, 31, 35, 38, 43, 46, 51, 55, 57, 62, 67, 69, 74, 77, 82, 86, 88, 93, 97, 100, 105, 109, 112, 117].map((x, i) => <rect key={x} x={x} width={[1.5, 3, 1, 2.2][i % 4]} height="24" fill="currentColor" />)}
  </svg>
);

/** Precio como en la góndola: soles grandes, céntimos arriba. */
const Precio = ({ centimos, className }) => {
  const [entero, decimal] = soles(centimos).split('.');
  return (
    <span className={cn('inline-flex items-start font-precio font-extrabold leading-none tracking-tight text-tinta-950', className)}>
      <span className="mr-0.5 mt-[0.12em] text-[0.45em] font-bold">S/</span>{entero}<span className="ml-0.5 mt-[0.08em] text-[0.5em]">{decimal}</span>
    </span>
  );
};

const Ticket = ({ lineas, total, papel, enEspera }) => (
  <div className="relative w-[336px]">
    {/* Ranura de la ticketera: el papel sale por debajo. */}
    <div className="relative z-10 -mx-4 h-4 rounded-full bg-tinta-950 shadow-[inset_0_2px_3px_rgb(255_255_255/0.14)]" aria-hidden="true" />
    <div className="-mt-2 overflow-hidden px-1 pb-6 [filter:drop-shadow(0_18px_22px_rgb(10_20_40/0.32))]">
      <motion.div animate={papel} initial={false}>
        {/* El recorte quita el filo de un píxel que la máscara deja bajo los dientes. */}
        <div className="papel-dentado bg-white px-6 pb-8 pt-7" style={{ clipPath: 'inset(0 0 1.5px)' }}>
          <div className="flex items-baseline justify-between gap-3 border-b border-dashed border-slate-300 pb-3">
            <p className="text-[17px] font-bold tracking-tight text-slate-950">Tu tienda</p>
            <p className="text-sm text-slate-600">{enEspera ? 'Sin ventas' : 'Ticket de ejemplo'}</p>
          </div>
          <ul className="min-h-[144px] py-2">
            {/* En pantallas bajas solo caben tres líneas, para que el total siempre se vea. */}
            {lineas.length > 3 && <li className="hidden pb-1 pt-0.5 text-sm text-slate-600 [@media(max-height:800px)]:block">{lineas.length === 4 ? '1 producto más' : `${lineas.length - 3} productos más`} arriba</li>}
            {enEspera
              ? [72, 56, 64].map((ancho) => <li key={ancho} className="flex h-12 items-center gap-3"><span className="h-9 w-9 rounded-lg bg-slate-100" /><span className="h-3 rounded bg-slate-100" style={{ width: `${ancho}%` }} /></li>)
              : lineas.map(({ id, nombre, dibujo, precio, cantidad }, i) => (
                <li key={id} className={cn('flex h-12 items-center gap-3', i < lineas.length - 3 && '[@media(max-height:800px)]:hidden')}>
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-slate-100"><Ilustracion tipo={dibujo} className="h-7 w-7" /></span>
                  <span className="min-w-0 flex-1 leading-tight"><span className="block truncate text-[15px] font-medium text-slate-950">{nombre}</span><span className="block text-sm tabular-nums text-slate-600">{cantidad} × {soles(precio)}</span></span>
                  <span className="font-precio text-xl font-bold tabular-nums text-slate-950">{soles(precio * cantidad)}</span>
                </li>
              ))}
          </ul>
          <div className="flex items-center justify-between border-t border-dashed border-slate-300 pt-3">
            <p className="text-lg font-bold text-slate-950">Total</p>
            {enEspera ? <span className="mb-1 h-6 w-24 rounded bg-slate-100" /> : <Precio centimos={total} className="text-[44px] tabular-nums" />}
          </div>
          {/* Solo si la pantalla es alta: el vuelto ya calculado. */}
          {!enEspera && total > 0 && (
            <dl className="mt-2 hidden space-y-0.5 text-[15px] text-slate-700 [@media(min-height:820px)]:block">
              <div className="flex justify-between"><dt>Efectivo</dt><dd>{soles(efectivo(total))}</dd></div>
              <div className="flex justify-between font-semibold text-slate-950"><dt>Vuelto</dt><dd>{soles(efectivo(total) - total)}</dd></div>
            </dl>
          )}
          <CodigoBarras className={cn('mt-4 h-9 w-full [@media(max-height:800px)]:hidden', enEspera ? 'text-slate-200' : 'text-tinta-950')} />
        </div>
      </motion.div>
    </div>
  </div>
);

const EscenaTienda = ({ enEspera = false }) => {
  const quieto = useReducedMotion();
  const papel = useAnimationControls();
  const [venta, setVenta] = useState(() => (quieto && !enEspera ? PRIMERA_VENTA.map((id) => ({ id, cantidad: 1 })) : []));
  const tocada = useRef(false);

  const agregar = (id) => {
    setVenta((v) => (v.some((l) => l.id === id) ? v.map((l) => (l.id === id ? { ...l, cantidad: Math.min(l.cantidad + 1, 99) } : l)) : [...v, { id, cantidad: 1 }]));
    if (!quieto) papel.start({ y: [-14, 0], transition: { duration: 0.22, ease: [0.22, 1, 0.36, 1] } });
  };
  // Una primera venta de muestra, una sola vez; se detiene en cuanto la persona toca algo.
  useEffect(() => {
    if (enEspera || quieto) return undefined;
    const pasos = PRIMERA_VENTA.map((id, i) => setTimeout(() => !tocada.current && agregar(id), 700 + i * 650));
    return () => pasos.forEach(clearTimeout);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const lineas = venta.map((l) => ({ ...GONDOLA.find((g) => g.id === l.id), cantidad: l.cantidad }));
  const total = lineas.reduce((s, l) => s + l.precio * l.cantidad, 0);

  return (
    <section aria-label={enEspera ? 'Tienda sin productos todavía' : 'Ejemplo de venta'} className="flex h-full flex-col overflow-hidden bg-marca-600">
      <div className="flex min-h-0 flex-1 justify-center overflow-hidden pt-8"><Ticket lineas={lineas} total={total} papel={papel} enEspera={enEspera} /></div>

      <div className="relative shrink-0 bg-marca-100">
        <div className="flex min-h-[44px] items-center justify-between gap-4 px-8 pt-3 text-[15px] text-marca-950">
          <p className="font-medium">{enEspera ? 'Tus productos aparecerán aquí cuando te agreguen a una empresa.' : 'Toca un producto: sale en el ticket.'}</p>
          {!enEspera && venta.length > 0 && <button type="button" onClick={() => { tocada.current = true; setVenta([]); }} className={cn('-my-2 min-h-[36px] shrink-0 rounded-lg px-2 font-semibold text-marca-800 hover:bg-marca-200', foco)}>Vaciar</button>}
        </div>
        <ul className="grid grid-cols-5 px-5 pt-1">
          {GONDOLA.map((g) => (
            <li key={g.id} className="min-w-0">
              <motion.button type="button" disabled={enEspera} onClick={() => { tocada.current = true; agregar(g.id); }} aria-label={`Agregar ${g.nombre}, S/ ${soles(g.precio)}`}
                whileHover={quieto || enEspera ? undefined : { y: -6 }} whileTap={quieto || enEspera ? undefined : { y: -2, scale: 0.96 }} transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                className={cn('flex w-full items-end justify-center rounded-xl focus-visible:ring-inset', foco, enEspera && 'opacity-25 grayscale')}>
                <span className="block" style={{ transform: `translateY(${((64 - g.suelo) / 64) * 100}%)` }}><Ilustracion tipo={g.dibujo} className="h-24 w-24 xl:h-28 xl:w-28 [@media(min-height:820px)]:xl:h-32 [@media(min-height:820px)]:xl:w-32" /></span>
              </motion.button>
            </li>
          ))}
        </ul>
        {/* Riel de la góndola con sus etiquetas. */}
        <div className="border-t-[6px] border-white bg-tinta-900 px-5 pb-4 pt-3">
          <div className="grid grid-cols-5 gap-2">
            {GONDOLA.map((g) => (
              <div key={g.id} className="min-w-0 rounded-[5px] bg-white px-2.5 pb-2 pt-1.5" aria-hidden="true">
                {enEspera
                  ? <><span className="mt-1 block h-3 w-3/4 rounded bg-slate-100" /><span className="mt-2 block h-6 w-1/2 rounded bg-slate-100" /></>
                  : <><span className="block truncate text-[13px] leading-5 text-slate-700">{g.nombre}</span><Precio centimos={g.precio} className="text-[30px]" /></>}
              </div>
            ))}
          </div>
          <p className="mt-3 flex items-center justify-end gap-2.5 text-sm text-slate-300">Un producto de <DataBusiness claro className="h-7" /></p>
        </div>
      </div>
    </section>
  );
};
export default EscenaTienda;
