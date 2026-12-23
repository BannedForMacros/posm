// Ventana de una venta. Se ve como el Modal del kit, pero sobre react-modal: anular y devolver abren encima
// el PIN del punto de venta, y con dos librerías de ventanas a la vez el foco no podría llegar al PIN.
import React from 'react';
import ReactModal from 'react-modal';
import { motion, useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';
import { BotonIcono } from '@/Components/kit';

const Ventana = ({ titulo, detalle, insignia, onCerrar, bloqueado = false, children }) => {
  const quieto = useReducedMotion();
  return (
    <ReactModal isOpen onRequestClose={bloqueado ? undefined : onCerrar} contentLabel={titulo} ariaHideApp={false}
      overlayClassName="fixed inset-0 z-[100] flex items-end justify-center bg-tinta-950/55 sm:items-center sm:p-6" className="w-full outline-none sm:max-w-3xl">
      <motion.div initial={quieto ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        className="flex max-h-[92dvh] flex-col overflow-hidden rounded-t-2xl bg-white shadow-flotante sm:max-h-[88dvh] sm:rounded-2xl">
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><h2 className="text-lg font-semibold tracking-tight text-slate-950">{titulo}</h2>{insignia}</div>
            {detalle && <p className="mt-0.5 text-sm text-slate-600">{detalle}</p>}
          </div>
          <BotonIcono icono={X} etiqueta="Cerrar" onClick={onCerrar} disabled={bloqueado} className="-mr-2 -mt-1.5" />
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
      </motion.div>
    </ReactModal>
  );
};

export default Ventana;
