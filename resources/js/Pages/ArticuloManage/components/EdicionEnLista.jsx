// Llenar muchas cifras seguidas sobre una lista: precios, stock inicial, mínimos.
import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Boton } from '@/Components/kit';
import { claseInput } from '@/Components/kit/base';
import { cn } from '@/lib/utils';
import { limpiarCantidad } from '../utils/articulo';

// Enter pasa a la misma columna de la fila siguiente, como en una hoja de cálculo.
const alSiguiente = (e) => {
  if (e.key !== 'Enter') return;
  e.preventDefault();
  const campos = [...document.querySelectorAll(`input[data-serie="${e.currentTarget.dataset.serie}"]`)];
  const otro = campos[campos.indexOf(e.currentTarget) + (e.shiftKey ? -1 : 1)];
  otro?.focus();
  otro?.select();
};

/**
 * Guarda su propio texto mientras se escribe: la tabla vuelve a dibujar las celdas con un paso de retraso
 * y, si el valor viniera solo de fuera, se perderían letras.
 * @param serie nombre de la columna: Enter recorre los campos que lo comparten.
 */
export const CampoCifra = ({ valor, onCambio, serie, etiqueta, prefijo, error, decimales = 4, className, ...props }) => {
  const campo = useRef(null);
  const [texto, setTexto] = useState(valor);
  useEffect(() => { if (document.activeElement !== campo.current) setTexto(valor); }, [valor]);
  const cambiar = (e) => {
    const limpio = limpiarCantidad(e.target.value, decimales);
    setTexto(limpio);
    onCambio(limpio);
  };
  return (
    <span className={cn('relative block w-28', className)}>
      {prefijo && <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-slate-600" aria-hidden="true">{prefijo}</span>}
      <input
        ref={campo}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        data-serie={serie}
        aria-label={etiqueta}
        aria-invalid={Boolean(error) || undefined}
        value={texto}
        placeholder="0"
        onFocus={(e) => e.target.select()}
        onKeyDown={alSiguiente}
        onChange={cambiar}
        className={claseInput(error, cn('mt-0 text-right tabular-nums', prefijo && 'pl-10'))}
        {...props}
      />
    </span>
  );
};

/** Barra que acompaña abajo mientras se edita: cuánto cambió y cómo guardarlo o dejarlo. */
export const BarraEdicion = ({ visible, texto, ayuda, onCancelar, onGuardar, guardando, textoGuardar, puedeGuardar = true }) => {
  const quieto = useReducedMotion();
  return (
    <AnimatePresence>
      {visible && (
        <motion.div initial={quieto ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.12 } }} transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="sticky bottom-4 z-20 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-tarjeta border border-slate-200 bg-white px-5 py-3 shadow-flotante">
          <div className="min-w-0" role="status">
            <p className="font-semibold text-slate-950">{texto}</p>
            {ayuda && <p className="text-sm text-slate-600 max-sm:hidden">{ayuda}</p>}
          </div>
          <div className="flex gap-2 max-sm:w-full max-sm:[&>*]:flex-1">
            <Boton onClick={onCancelar} disabled={guardando}>Cancelar</Boton>
            <Boton variante="primario" onClick={onGuardar} cargando={guardando} disabled={!puedeGuardar}>{textoGuardar}</Boton>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
