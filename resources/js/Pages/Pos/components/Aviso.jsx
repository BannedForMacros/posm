// Mensaje breve que no detiene la venta. Los errores duran más que las confirmaciones.
import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import { CircleAlert, X } from 'lucide-react';
import { cn } from '@/lib/utils';

const Aviso = ({ aviso, onCerrar }) => {
  useEffect(() => {
    if (!aviso) return undefined;
    const t = setTimeout(onCerrar, aviso.error || aviso.accion ? 7000 : 3500);
    return () => clearTimeout(t);
  }, [aviso, onCerrar]);

  return (
    <div className="pointer-events-none fixed inset-x-3 bottom-24 z-[950] flex justify-center md:bottom-5 md:right-4 md:left-[calc(21rem+1rem)] lg:left-[25rem] xl:left-[27rem]">
        {aviso && (
          <motion.div
            key={aviso.id}
            role={aviso.error ? 'alert' : 'status'}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.15, ease: 'easeOut' }}
            className={cn('pointer-events-auto flex max-w-xl items-center gap-2 rounded-xl py-1 pl-4 pr-1 text-base font-medium text-white shadow-xl', aviso.error ? 'bg-red-700' : 'bg-slate-950')}
          >
            {aviso.error && <CircleAlert className="h-5 w-5 shrink-0" />}
            <span className="py-2">{aviso.texto}</span>
            {aviso.accion && (
              <button type="button" onClick={aviso.accion.alTocar}
                className="h-11 shrink-0 rounded-lg px-3 font-bold underline underline-offset-4 hover:bg-white/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-white">
                {aviso.accion.texto}
              </button>
            )}
            <button type="button" onClick={onCerrar} aria-label="Cerrar mensaje"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg hover:bg-white/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-white">
              <X className="h-5 w-5" />
            </button>
          </motion.div>
        )}
    </div>
  );
};

export default Aviso;
