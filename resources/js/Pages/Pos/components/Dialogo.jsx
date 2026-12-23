// Diálogo del punto de venta: hoja inferior en el teléfono, ventana centrada en el resto.
import React from 'react';
import ReactModal from 'react-modal';
import { motion } from 'framer-motion';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

export const foco = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-marca-600 focus-visible:ring-offset-2';

export const Boton = ({ variante = 'primario', className, ...props }) => (
  <button
    type="button"
    className={cn(
      'inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-5 text-base font-semibold transition-[background-color,transform,opacity] duration-150 ease-out active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50',
      foco,
      variante === 'primario' && 'bg-marca-600 text-white hover:bg-marca-700',
      variante === 'secundario' && 'border border-slate-300 bg-white text-slate-900 hover:bg-slate-100',
      className
    )}
    {...props}
  />
);

const Dialogo = ({ titulo, onCerrar, bloqueado = false, ancho = 'sm:max-w-md', children, devolverFoco = true, onAbierto }) => (
  <ReactModal
    isOpen
    onRequestClose={bloqueado ? undefined : onCerrar}
    onAfterOpen={onAbierto}
    contentLabel={titulo}
    ariaHideApp={false}
    shouldReturnFocusAfterClose={devolverFoco}
    overlayClassName="fixed inset-0 z-[900] flex items-end justify-center bg-tinta-950/60 sm:items-center sm:p-4"
    className={cn('w-full outline-none', ancho)}
  >
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.16, ease: 'easeOut' }}
      className="flex max-h-[96dvh] flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl"
    >
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 py-2 pl-5 pr-2">
        <h2 className="min-w-0 truncate text-lg font-bold text-slate-950">{titulo}</h2>
        <button
          type="button"
          onClick={onCerrar}
          disabled={bloqueado}
          aria-label="Cerrar"
          className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-600 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-950 disabled:opacity-40', foco)}
        >
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
    </motion.div>
  </ReactModal>
);

export default Dialogo;
