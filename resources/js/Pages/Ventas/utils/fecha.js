/** 'AAAA-MM-DD' → 'DD/MM/AA'. Sin new Date(): lo toma como UTC y en Perú muestra el día anterior. */
export const formatoFecha = (iso) => {
  const [anio, mes, dia] = String(iso ?? '').slice(0, 10).split('-');
  return dia ? `${dia}/${mes}/${anio.slice(2)}` : '—';
};
