// En el teléfono el carrito es una barra inferior que se abre a pantalla completa.
import React, { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, ShoppingCart } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatoCantidad, formatoSoles } from '@/Pages/Ventas/utils/venta';
import Carrito from './Carrito';
import { foco } from './Dialogo';
import VentaRegistrada from './VentaRegistrada';

const CarritoMovil = ({ abierto, onAbrir, onCerrar, ...carrito }) => {
  const { lineas, calculo, venta, onImprimir, onCerrarVenta, onCobrar } = carrito;
  const cerrarRef = useRef(null);
  const unidades = lineas.reduce((n, l) => n + (l.articulo.por_medida ? 1 : l.cantidad), 0);

  useEffect(() => { if (abierto) cerrarRef.current?.focus(); }, [abierto]);

  return (
    <>
      {venta && !lineas.length && (
        <div className="shrink-0 border-t-4 border-green-700 bg-white shadow-[0_-8px_24px_rgb(2_6_23/0.12)]">
          <VentaRegistrada venta={venta} onImprimir={onImprimir} onCerrar={onCerrarVenta} className="py-4" />
        </div>
      )}
      <div className="flex shrink-0 gap-2 border-t border-slate-300 bg-white p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <button type="button" onClick={onAbrir} aria-label={`Ver la venta: ${formatoCantidad(unidades)} productos`}
          className={cn('flex h-14 items-center gap-2 rounded-xl border border-slate-300 px-4 text-base font-bold tabular-nums text-slate-950 active:bg-slate-100', foco)}>
          <ShoppingCart className="h-5 w-5" /> {formatoCantidad(unidades)}
        </button>
        <button type="button" onClick={lineas.length ? onCobrar : onAbrir}
          className={cn('h-14 flex-1 rounded-xl text-xl font-bold tabular-nums', lineas.length ? 'bg-acento-500 text-tinta-950 active:bg-acento-400' : 'bg-slate-200 text-slate-600', foco)}>
          {lineas.length ? `Cobrar ${formatoSoles(calculo.total)}` : 'Venta vacía'}
        </button>
      </div>
      <AnimatePresence>
        {abierto && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Venta en curso"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-0 z-[800] bg-white pb-[env(safe-area-inset-bottom)]"
          >
            <Carrito
              {...carrito}
              encabezado={(
                <div className="flex h-14 shrink-0 items-center justify-between bg-tinta-950 pl-4 pr-1.5 text-white">
                  <h2 className="text-lg font-bold">Venta en curso</h2>
                  <button ref={cerrarRef} type="button" onClick={onCerrar}
                    className="inline-flex h-11 items-center gap-1.5 rounded-lg px-3 text-[15px] font-medium hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-marca-400">
                    <ChevronDown className="h-5 w-5" /> Seguir agregando
                  </button>
                </div>
              )}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default CarritoMovil;
