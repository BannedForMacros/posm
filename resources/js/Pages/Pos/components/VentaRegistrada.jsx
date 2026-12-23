// Confirmación de la última venta. Ocupa el lugar del carrito vacío: no hay que cerrarla para
// seguir, el siguiente producto la reemplaza.
import React from 'react';
import { motion } from 'framer-motion';
import { CircleCheck, Printer, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatoSoles } from '@/Pages/Ventas/utils/venta';
import { formatoFecha } from '@/Pages/Ventas/utils/fecha';
import { Boton, foco } from './Dialogo';
import { sinRobarFoco } from './TecladoNumerico';

const VentaRegistrada = ({ venta, onImprimir, onCerrar, className }) => (
  <motion.div
    key={`${venta.serie}-${venta.numero}`}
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
    <p className="mt-2 text-lg font-bold text-slate-950">{venta.tipo} {venta.serie}-{venta.numero}</p>
    <p className="text-[15px] tabular-nums text-slate-600">Total {formatoSoles(venta.total)}{venta.descuento > 0 && `, ahorró ${formatoSoles(venta.descuento)}`}</p>
    {venta.vuelto > 0 ? (
      <p className="mt-5">
        <span className="block text-lg font-semibold text-slate-700">Vuelto</span>
        <span className="block font-precio text-6xl font-extrabold tabular-nums tracking-tight text-green-700">{formatoSoles(venta.vuelto)}</span>
      </p>
    ) : !venta.credito && venta.total > 0 && <p className="mt-4 text-lg font-semibold text-slate-700">Pago exacto, sin vuelto</p>}
    {venta.credito > 0 && (
      <p className="mt-4 text-base text-slate-700">
        <strong className="block text-lg tabular-nums text-slate-950">{venta.cliente} debe {formatoSoles(venta.credito)}</strong>
        Vence el {formatoFecha(venta.vence)}
      </p>
    )}
    <Boton variante="secundario" onMouseDown={sinRobarFoco} onClick={onImprimir} className="mt-5"><Printer className="h-5 w-5" /> Imprimir ticket</Boton>
  </motion.div>
);

export default VentaRegistrada;
