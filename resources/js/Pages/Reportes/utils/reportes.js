// Periodos, textos y formatos compartidos por Reportes y el panel de inicio.
import { formatoFecha, formatoHora } from '@/Pages/Ventas/utils/fecha';
import { formatoSoles } from '@/Pages/Ventas/utils/venta';

export const DIAS = ['', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
export const MESES = ['', 'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Setiembre', 'Octubre', 'Noviembre', 'Diciembre'];
export const TIPOS = { descuento: 'Descuento', precio: 'Cambio de precio', credito: 'Crédito', anulacion: 'Anulación', devolucion: 'Devolución' };

// Las fechas viajan como 'AAAA-MM-DD' y se calculan en UTC para que el huso del equipo no las corra un día.
const leer = (s) => new Date(`${s}T00:00:00Z`);
const escribir = (d) => d.toISOString().slice(0, 10);

export const hoy = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' });
export const sumarDias = (s, n) => { const d = leer(s); d.setUTCDate(d.getUTCDate() + n); return escribir(d); };
export const diaSemana = (s) => leer(s).getUTCDay() || 7;

export const periodos = () => {
  const h = hoy();
  const inicioMes = `${h.slice(0, 8)}01`;
  const finMesPasado = sumarDias(inicioMes, -1);
  return [
    { clave: 'hoy', nombre: 'Hoy', desde: h, hasta: h },
    { clave: 'ayer', nombre: 'Ayer', desde: sumarDias(h, -1), hasta: sumarDias(h, -1) },
    { clave: 'semana', nombre: 'Esta semana', desde: sumarDias(h, 1 - diaSemana(h)), hasta: h },
    { clave: 'mes', nombre: 'Este mes', desde: inicioMes, hasta: h },
    { clave: 'mes_pasado', nombre: 'Mes pasado', desde: `${finMesPasado.slice(0, 8)}01`, hasta: finMesPasado },
  ];
};

const corta = (s, conAnio) => leer(s).toLocaleDateString('es-PE', { timeZone: 'UTC', day: 'numeric', month: 'short', ...(conAnio ? { year: 'numeric' } : {}) }).replace('.', '');

/** "mié 16 dic" · "1 al 23 de noviembre" · "28 dic 2025 al 3 ene 2026" */
export const rango = (desde, hasta) => {
  const otroAnio = desde.slice(0, 4) !== hoy().slice(0, 4) || hasta.slice(0, 4) !== hoy().slice(0, 4);
  if (desde === hasta) return `${DIAS[diaSemana(desde)].toLowerCase()} ${corta(desde, otroAnio)}`;
  if (desde.slice(0, 7) === hasta.slice(0, 7)) {
    return `${Number(desde.slice(8))} al ${Number(hasta.slice(8))} de ${MESES[Number(desde.slice(5, 7))].toLowerCase()}${otroAnio ? ` de ${desde.slice(0, 4)}` : ''}`;
  }
  return `${corta(desde, otroAnio)} al ${corta(hasta, otroAnio)}`;
};

/** Lo mismo con artículo: "el miércoles 16 dic" · "del 1 al 23 de noviembre" */
export const rangoConArticulo = (desde, hasta) => `${desde === hasta ? 'el' : 'del'} ${rango(desde, hasta)}`;

/** "Mié 23 dic" */
export const fechaConDia = (s) => `${DIAS[diaSemana(s)].slice(0, 3)} ${corta(s, false)}`;
export const fechaCorta = (s) => corta(s, false);
export const mesCorto = (aaaaMm) => `${MESES[Number(aaaaMm.slice(5, 7))].slice(0, 3)} ${aaaaMm.slice(2, 4)}`;
/** 15 → '3 p. m.' */
export const hora = (h) => (h === null ? 'Sin hora registrada' : formatoHora(`${h}:00`).replace(':00', ''));
/** '2026-12-23 09:48:20' → '23/12/2026 9:48 a. m.' */
export const fechaHora = (s) => `${formatoFecha(s)} ${formatoHora(s.slice(11))}`.trim();

export const soles = formatoSoles;
export const numero = (n, decimales = 0) => (Number(n) || 0).toLocaleString('es-PE', { maximumFractionDigits: decimales });
export const parte = (n, total) => (total > 0 ? Math.max(0, (n / total) * 100) : 0);
export const porcentaje = (n) => `${n > 0 && n < 0.1 ? '<0.1' : numero(n, 1)} %`;

export const normalizar = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Más de dos meses no caben día por día: se agrupan por mes. */
export const serieDeDias = (dias) => {
  if (dias.length <= 62) return { porMes: false, puntos: dias.map((d) => ({ nombre: fechaCorta(d.dia), detalle: `${DIAS[diaSemana(d.dia)]} ${fechaCorta(d.dia)}`, valor: d.neto, ventas: d.ventas })) };
  const meses = new Map();
  dias.forEach((d) => {
    const k = d.dia.slice(0, 7);
    const m = meses.get(k) ?? { nombre: mesCorto(k), valor: 0, ventas: 0 };
    meses.set(k, { ...m, valor: m.valor + d.neto, ventas: m.ventas + d.ventas });
  });
  return { porMes: true, puntos: [...meses.values()] };
};
