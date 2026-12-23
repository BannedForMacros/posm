// Cómo se explican las promociones en palabras. El cálculo es el mismo del punto de venta.
import { calcularVenta } from '@/Pages/Pos/utils/precios';
import { formatoCantidad, formatoSoles } from '@/Pages/Ventas/utils/venta';

export const TIPOS = {
  porcentaje: { nombre: 'Porcentaje de descuento', ayuda: 'Rebaja un % del precio. Ej. 20\u00a0% menos.' },
  precio: { nombre: 'Precio especial', ayuda: 'Se cobra otro precio mientras dure. Ej. a S/ 4.50.' },
  lleva_paga: { nombre: 'Lleva más, paga menos', ayuda: 'Regala unidades del mismo artículo. Ej. 3 x 2.' },
  por_cantidad: { nombre: 'Descuento por cantidad', ayuda: 'Rebaja un % a quien lleva varias. Ej. desde 6.' },
};

export const ESTADOS = {
  vigente: { nombre: 'Vigente', plural: 'Vigentes' },
  programada: { nombre: 'Programada', plural: 'Programadas' },
  pausada: { nombre: 'Pausada', plural: 'Pausadas' },
  vencida: { nombre: 'Vencida', plural: 'Vencidas' },
};

export const DIAS = [
  { n: 1, corto: 'Lun', nombre: 'lunes' }, { n: 2, corto: 'Mar', nombre: 'martes' }, { n: 3, corto: 'Mié', nombre: 'miércoles' },
  { n: 4, corto: 'Jue', nombre: 'jueves' }, { n: 5, corto: 'Vie', nombre: 'viernes' }, { n: 6, corto: 'Sáb', nombre: 'sábado' },
  { n: 7, corto: 'Dom', nombre: 'domingo' },
];

const enumerar = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} y ${l[l.length - 1]}`);

export const textoDias = (dias) => {
  if (!dias?.length || dias.length === 7) return 'Todos los días';
  const orden = [...dias].sort((a, b) => a - b);
  if (orden.join() === '1,2,3,4,5') return 'De lunes a viernes';
  return `Solo ${enumerar(orden.map((n) => DIAS[n - 1].nombre))}`;
};

export const textoFecha = (iso) => (iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '');

export const textoFechas = ({ inicia, termina }) => {
  if (!termina) return `Desde el ${textoFecha(inicia)}, sin fin`;
  return inicia === termina ? `Solo el ${textoFecha(inicia)}` : `Del ${textoFecha(inicia)} al ${textoFecha(termina)}`;
};

const num = (n) => formatoCantidad(n);

/** "Lleva 3, paga 2" */
export const regla = (p) => ({
  porcentaje: () => `${num(p.valor)} % de descuento`,
  precio: () => `A ${formatoSoles(p.valor)} cada uno`,
  lleva_paga: () => `Lleva ${p.lleva}, paga ${p.paga}`,
  por_cantidad: () => `${num(p.valor)} % desde ${num(p.desde)} unidades`,
}[p.tipo]?.() ?? '');

/** Lo mismo en corto, para la etiqueta de góndola: "3 × 2", "−20 %", "S/ 4.50". */
export const etiqueta = (p) => ({
  porcentaje: () => (Number(p.valor) > 0 ? { grande: `−${num(p.valor)} %` } : null),
  precio: () => (Number(p.valor) > 0 ? { grande: formatoSoles(p.valor) } : null),
  lleva_paga: () => (Number(p.lleva) > 0 && Number(p.paga) > 0 ? { grande: `${Number(p.lleva)} × ${Number(p.paga)}` } : null),
  por_cantidad: () => (Number(p.valor) > 0 ? { grande: `−${num(p.valor)} %`, chica: Number(p.desde) > 0 ? `desde ${num(p.desde)}` : undefined } : null),
}[p.tipo]?.() ?? null);

export const PRECIO_EJEMPLO = 10;

/**
 * Ejemplo vivo de la promoción a medio llenar.
 * @param precioReal precio normal del artículo, si se conoce; si no, se usa PRECIO_EJEMPLO
 * @returns {{ texto:string, detalle:string, aviso:string|null }|null} null = faltan datos
 */
export const ejemplo = (p, precioReal) => {
  const precio = precioReal > 0 ? precioReal : PRECIO_EJEMPLO;
  const valor = Number(p.valor);
  const cantidad = { lleva_paga: Number(p.lleva), por_cantidad: Number(p.desde) }[p.tipo] ?? 1;
  const listo = {
    porcentaje: valor > 0 && valor <= 100,
    precio: valor > 0,
    lleva_paga: Number(p.lleva) >= 2 && Number(p.paga) >= 1 && Number(p.paga) < Number(p.lleva),
    por_cantidad: valor > 0 && valor <= 100 && Number(p.desde) > 0,
  }[p.tipo];
  if (!listo) return null;

  const r = calcularVenta([{ cod_articulo: 1, codfamilia: null, cantidad, precio, descuento: 0 }], 0,
    [{ id: 1, nombre: '', alcance: 'todo', tipo: p.tipo, valor, lleva: Number(p.lleva), paga: Number(p.paga), desde: Number(p.desde) }]);
  const total = formatoSoles(r.total);
  const normal = formatoSoles(r.bruto);

  switch (p.tipo) {
    case 'porcentaje':
      return {
        texto: `${formatoSoles(precio)} con ${num(valor)} % menos = ${total}`,
        detalle: `El cliente ahorra ${formatoSoles(r.descuento)} en cada uno.`,
        aviso: valor === 100 ? 'Con 100 % se regala.' : null,
      };
    case 'precio':
      if (!(precioReal > 0)) return { texto: `Se cobra ${formatoSoles(valor)} cada uno`, detalle: 'Lo que ya cuesta menos se queda con su precio.', aviso: null };
      return {
        texto: r.descuento > 0 ? `Se cobra ${total} en vez de ${normal}` : `Se sigue cobrando ${normal}`,
        detalle: r.descuento > 0 ? `El cliente ahorra ${formatoSoles(r.descuento)} en cada uno.` : '',
        aviso: r.descuento > 0 ? null : `El precio normal es ${normal}: esta promoción no rebaja nada.`,
      };
    case 'lleva_paga':
      return {
        texto: `Lleva ${p.lleva}, paga ${p.paga}: ${p.lleva} × ${formatoSoles(precio)} = ${total}`,
        detalle: `En vez de ${normal}. Vale por cada ${p.lleva} unidades del mismo artículo; no se juntan artículos distintos.`,
        aviso: null,
      };
    default:
      return {
        texto: `${num(cantidad)} × ${formatoSoles(precio)} con ${num(valor)} % menos = ${total}`,
        detalle: `En vez de ${normal}. Con menos de ${num(cantidad)} se cobra el precio normal.`,
        aviso: valor === 100 ? 'Con 100 % se regala.' : null,
      };
  }
};
