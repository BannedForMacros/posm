// Ventana única del sistema: en el celular sube desde abajo, en la computadora aparece al centro.
import React from 'react';
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from '@headlessui/react';
import { TriangleAlert, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Boton, BotonIcono } from './base';

const ANCHOS = { sm: 'sm:max-w-md', md: 'sm:max-w-xl', lg: 'sm:max-w-3xl', xl: 'sm:max-w-5xl', total: 'sm:max-w-[min(1400px,95vw)]' };

/** `pie` queda fijo abajo. `bloqueado` impide cerrar mientras se guarda. */
const Modal = ({ abierto, onCerrar, titulo, detalle, ancho = 'md', pie, bloqueado = false, sinRelleno = false, children, initialFocus }) => (
  <Dialog open={Boolean(abierto)} onClose={() => !bloqueado && onCerrar()} initialFocus={initialFocus} className="relative z-[100]">
    <DialogBackdrop transition className="fixed inset-0 bg-tinta-950/55 transition-opacity duration-200 ease-out data-[closed]:opacity-0" />
    <div className="fixed inset-0 flex items-end justify-center sm:items-center sm:p-6">
      <DialogPanel transition className={cn(
        'flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-flotante sm:max-h-[88dvh] sm:rounded-2xl',
        'transition duration-200 ease-salida data-[closed]:translate-y-6 data-[closed]:opacity-0 sm:data-[closed]:translate-y-2 sm:data-[closed]:scale-[0.98]', ANCHOS[ancho],
      )}>
        <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
          <div className="min-w-0">
            <DialogTitle className="text-lg font-semibold tracking-tight text-slate-950">{titulo}</DialogTitle>
            {detalle && <p className="mt-0.5 text-sm text-slate-600">{detalle}</p>}
          </div>
          <BotonIcono icono={X} etiqueta="Cerrar" onClick={onCerrar} disabled={bloqueado} className="-mr-2 -mt-1.5" />
        </header>
        <div className={cn('min-h-0 flex-1 overflow-y-auto overscroll-contain', !sinRelleno && 'px-5 py-5')}>{children}</div>
        {pie && <footer className="flex flex-col-reverse gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3.5 sm:flex-row sm:justify-end">{pie}</footer>}
      </DialogPanel>
    </div>
  </Dialog>
);

export const Confirmar = ({ abierto, onCerrar, onConfirmar, titulo, children, confirmar = 'Eliminar', cancelar = 'Cancelar', cargando = false, peligro = true }) => (
  <Modal abierto={abierto} onCerrar={onCerrar} titulo={titulo} ancho="sm" bloqueado={cargando} pie={(
    <>
      <Boton onClick={onCerrar} disabled={cargando}>{cancelar}</Boton>
      <Boton variante={peligro ? 'peligro' : 'primario'} onClick={onConfirmar} cargando={cargando}>{confirmar}</Boton>
    </>
  )}>
    <div className="flex items-start gap-4">
      {peligro && <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-red-50 text-red-600"><TriangleAlert className="h-5 w-5" aria-hidden="true" /></span>}
      <div className="min-w-0 pt-0.5 text-slate-700">{children}</div>
    </div>
  </Modal>
);
export default Modal;
