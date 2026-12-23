/** 'AAAA-MM-DD' → 'DD/MM/AAAA'. Sin new Date(): lo toma como UTC y en Perú muestra el día anterior. */
export const formatoFecha = (iso) => {
  const [anio, mes, dia] = String(iso ?? '').slice(0, 10).split('-');
  return dia ? `${dia}/${mes}/${anio}` : '—';
};

/** '20:23:00' → '8:23 p. m.'. En ventas antiguas la hora puede faltar: devuelve ''. */
export const formatoHora = (texto) => {
  const [, h, m] = String(texto ?? '').trim().match(/^(\d{1,2}):(\d{2})/) ?? [];
  return h === undefined || Number(h) > 23 ? '' : `${Number(h) % 12 || 12}:${m} ${Number(h) < 12 ? 'a.' : 'p.'} m.`;
};

/** Fecha y hora de emisión: "23/12/2026 2:05 p. m.". */
export const emision = (v) => `${formatoFecha(v.FEMI_VENTA)} ${formatoHora(v.HORAEMISION)}`.trim();
