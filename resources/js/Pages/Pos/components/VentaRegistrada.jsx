// Confirmación de la última venta. Ocupa el lugar del carrito vacío: no hay que cerrarla para
// seguir, el siguiente producto la reemplaza.
import React from 'react';
import { motion } from 'framer-motion';
import { CircleCheck, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatoSoles } from '@/Pages/Ventas/utils/venta';
import { foco } from './Dialogo';

const VentaRegistrada = ({ venta, onCerrar, className }) => (
  <motion.div
    key={venta.numero}
    role="status"
    initial={{ opacity: 0, y: 10 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.2, ease: 'easeOut' }}
    className={cn('relative flex flex-col items-center justify-center px-6 py-8 text-center', className)}
  >
    <button type="button" onClick={onCerrar} aria-label="Cerrar confirmación"
      className={cn('absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100', foco)}>
      <X className="h-5 w-5" />
    </button>
    <CircleCheck className="h-12 w-12 text-green-700" strokeWidth={1.75} />
    <p className="mt-2 text-lg font-bold text-slate-950">{venta.tipo} {venta.numero}</p>
    <p className="text-[15px] tabular-nums text-slate-600">Total {formatoSoles(venta.total)}</p>
    {venta.vuelto > 0 ? (
      <p className="mt-5">
        <span className="block text-lg font-semibold text-slate-700">Vuelto</span>
        <span className="block text-5xl font-extrabold tabular-nums tracking-tight text-green-700">{formatoSoles(venta.vuelto)}</span>
      </p>
    ) : <p className="mt-4 text-lg font-semibold text-slate-700">Pago exacto, sin vuelto</p>}
  </motion.div>
);

export default VentaRegistrada;
