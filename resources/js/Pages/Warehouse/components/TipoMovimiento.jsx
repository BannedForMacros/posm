// Ingreso y salida se distinguen por ícono, color y signo a la vez.
import React from 'react';
import { ArrowDownToLine, ArrowRightLeft, ArrowUpFromLine } from 'lucide-react';
import { cn } from '@/lib/utils';
import { cantidad } from '@/Pages/ArticuloManage/utils/articulo';
import { signo } from '@/Pages/Inventario/utils/stock';

const TIPOS = {
  1: { nombre: 'Ingreso', icono: ArrowDownToLine, cuadro: 'bg-emerald-50 text-emerald-700', texto: 'text-emerald-700' },
  '-1': { nombre: 'Salida', icono: ArrowUpFromLine, cuadro: 'bg-red-50 text-red-700', texto: 'text-red-700' },
  0: { nombre: 'Transferencia', icono: ArrowRightLeft, cuadro: 'bg-slate-100 text-slate-700', texto: 'text-slate-900' },
};
export const tipoDe = (tipo) => TIPOS[signo(tipo)];

export const IconoMovimiento = ({ tipo, className }) => {
  const { icono: Icono, cuadro } = tipoDe(tipo);
  return <span className={cn('grid h-11 w-11 shrink-0 place-items-center rounded-lg', cuadro, className)}><Icono className="h-5 w-5" aria-hidden="true" /></span>;
};

/** +12 en verde, −3 en rojo. */
export const CantidadMovida = ({ tipo, valor, className }) => {
  const s = signo(tipo);
  return <span className={cn('whitespace-nowrap font-bold tabular-nums', tipoDe(tipo).texto, className)}>{s > 0 ? '+' : s < 0 ? '−' : ''}{cantidad(valor)}</span>;
};

/** Comprobante del que viene el movimiento: "Boleta B001-3". Los antiguos solo tienen el número de compra. */
export const origenDe = (doc) => doc?.referencia || (doc?.facturacion_id ? `Compra n.º ${doc.facturacion_id}` : '');
