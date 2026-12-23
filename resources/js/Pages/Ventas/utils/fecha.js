/** 'AAAA-MM-DD' → 'DD/MM/AA'. Sin new Date(): lo toma como UTC y en Perú muestra el día anterior. */
export const formatoFecha = (iso) => {
  const [anio, mes, dia] = String(iso ?? '').slice(0, 10).split('-');
  return dia ? `${dia}/${mes}/${anio.slice(2)}` : '—';
};

/** Fecha y hora de emisión: "23/12/26 14:05". En ventas antiguas la hora puede faltar. */
export const emision = (v) => `${formatoFecha(v.FEMI_VENTA)} ${String(v.HORAEMISION ?? '').trim().slice(0, 5)}`.trim();
