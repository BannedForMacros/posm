// Atajos reales del punto de venta. Las teclas responden si el visitante las presiona.
import React, { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

const TECLAS = [['F2', 'Buscar'], ['F4', 'Cliente'], ['F6', 'Descuento'], ['F8', 'En espera'], ['F9', 'Cobrar']];

const Teclado = () => {
  const [baja, setBaja] = useState(null);
  useEffect(() => {
    const abajo = (e) => { if (TECLAS.some(([t]) => t === e.key)) { e.preventDefault(); setBaja(e.key); } };
    const arriba = () => setBaja(null);
    window.addEventListener('keydown', abajo);
    window.addEventListener('keyup', arriba);
    return () => { window.removeEventListener('keydown', abajo); window.removeEventListener('keyup', arriba); };
  }, []);
  return (
    <section className="border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-[1240px] px-5 py-20 sm:px-8 lg:py-28">
        <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-5">
          <h2 className="max-w-xl text-[30px] font-normal leading-[1.12] !tracking-[-0.04em] text-slate-950 sm:text-[44px]">Se cobra <strong className="font-bold">sin soltar el teclado.</strong></h2>
          <p className="max-w-md text-lg text-slate-600">O tocando la pantalla, o con lector de código de barras. En computadora, tablet y celular, con ticket de 58 u 80 mm.</p>
        </div>
        <div className="mt-12 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-[1fr_1fr_1fr_1fr_1.7fr] lg:gap-4">
          {TECLAS.map(([t, n]) => {
            const cobrar = t === 'F9';
            return (
              <button key={t} type="button" onPointerDown={() => setBaja(t)} onPointerUp={() => setBaja(null)} onPointerLeave={() => setBaja(null)}
                className={cn('flex h-36 flex-col justify-between rounded-2xl border p-5 text-left transition-[transform,box-shadow] duration-100 ease-out focus:outline-none focus-visible:ring-2 focus-visible:ring-marca-500 focus-visible:ring-offset-4 sm:h-44',
                  cobrar ? 'col-span-2 border-acento-700 bg-acento-500 text-tinta-950 shadow-[inset_0_2px_0_rgb(255_255_255/0.4),inset_0_-8px_0_#00a88c,0_14px_24px_-12px_rgb(15_24_48/0.5)] sm:col-span-1' : 'border-slate-300 bg-slate-50 text-slate-950 shadow-[inset_0_2px_0_#fff,inset_0_-8px_0_#dbe2ec,0_14px_24px_-14px_rgb(15_24_48/0.35)]',
                  baja === t && 'translate-y-[5px] !shadow-[inset_0_2px_0_rgb(255_255_255/0.2),inset_0_-3px_0_rgb(15_24_48/0.15)]')}>
                <span className="text-lg font-semibold">{t}</span>
                <span className={cn('pb-1.5 font-titulo font-bold tracking-tight', cobrar ? 'text-4xl' : 'text-2xl')}>{n}</span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
export default Teclado;
