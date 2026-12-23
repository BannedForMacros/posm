// Listado, anulación y devolución de ventas ya registradas.
import { formatoSoles } from './venta';

const NOMBRES = { '01': 'Factura', '03': 'Boleta', 12: 'Ticket' };

export const comprobante = (v) => `${NOMBRES[v.COD_DOCUMENTO] ?? `Documento ${v.COD_DOCUMENTO}`} ${v.SERI_VENTA}-${v.NUME_VENTA}`;
export const claveVenta = (v) => `${v.COD_DOCUMENTO}|${v.SERI_VENTA}|${v.NUME_VENTA}`;
export const rutaVenta = (v) => [v.COD_DOCUMENTO, v.SERI_VENTA, v.NUME_VENTA].map(encodeURIComponent).join('/');
export const datosVenta = (v) => ({ cod_documento: v.COD_DOCUMENTO, serie: v.SERI_VENTA, numero: v.NUME_VENTA });

export const ANULADA = 'anulada';
export const DEVUELTA = 'devolucion';
export const VIGENTE = 'vigente';
/** Sin dato (ventas antiguas) es vigente; solo el 0 es anulada. */
export const estadoVenta = (v) => {
  if (v.ESTA_VENTA !== null && v.ESTA_VENTA !== undefined && Number(v.ESTA_VENTA) === 0) return ANULADA;
  return v.devuelto !== undefined ? DEVUELTA : VIGENTE;
};

const centimos = (n) => Math.round(Number((Number(n) * 100).toFixed(6)));

/** Importe de devolver `cantidad` de una línea. Igual que ReversoVenta::montoDe: sobre lo acumulado. */
export const montoLinea = (l, cantidad) => {
  if (!(cantidad > 0)) return 0;
  const neto = centimos(l.importe);
  const hasta = Number((l.devuelto + cantidad).toFixed(4));
  const acumulado = hasta >= l.cantidad ? neto : Math.round(Number(((neto * hasta) / l.cantidad).toFixed(6)));
  return Math.max(0, acumulado - centimos(l.monto_devuelto)) / 100;
};

export const porDevolver = (l) => Math.max(0, Number((l.cantidad - l.devuelto).toFixed(4)));

/** "S/ 20.00 en efectivo y S/ 30.00 por Yape" */
export const enPalabras = (partes) => partes
  .map((p) => `${formatoSoles(p.monto)} ${p.efectivo ? 'en efectivo' : `por ${p.forma}`}`)
  .join(', ').replace(/, ([^,]*)$/, ' y $1');
