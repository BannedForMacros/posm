// Tipos de permiso usados en la caja: nombre del filtro, ícono y color.
import { BadgePercent, Ban, FileClock, HandCoins, KeyRound, Tag, Undo2 } from 'lucide-react';

export const TIPOS = {
  descuento: { nombre: 'Descuentos', icono: BadgePercent, tono: 'marca' },
  precio: { nombre: 'Cambios de precio', icono: Tag, tono: 'marca' },
  credito: { nombre: 'Ventas al crédito', icono: HandCoins, tono: 'marca' },
  anulacion: { nombre: 'Anulaciones', icono: Ban, tono: 'mal' },
  devolucion: { nombre: 'Devoluciones', icono: Undo2, tono: 'alerta' },
  cotizacion: { nombre: 'Cotizaciones largas', icono: FileClock, tono: 'marca' },
  pin_fallido: { nombre: 'PIN incorrectos', icono: KeyRound, tono: 'mal' },
};

export const tipoDe = (t) => TIPOS[t] ?? { nombre: t, icono: KeyRound, tono: 'neutro' };
