// Cálculos y formatos que comparten Stock, Stock inicial, Movimientos y Documentos de almacén.

/** "2026-12-23 10:28:23" (hora del negocio) o ISO → Date. */
const aFecha = (v) => (v ? new Date(typeof v === 'string' ? v.replace(' ', 'T') : v) : null);

/** 23/12/2026 */
export const fecha = (v) => aFecha(v)?.toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' }) ?? '';

/** 10:28 a. m. */
export const hora = (v) => aFecha(v)?.toLocaleTimeString('es-PE', { hour: 'numeric', minute: '2-digit', hour12: true }) ?? '';

export const diasDesde = (v) => {
  const d = aFecha(v);
  if (!d) return Infinity;
  const hoy = new Date();
  return Math.round((new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000);
};

/** Orden de urgencia: lo agotado primero. */
export const NIVELES = {
  agotado: { orden: 0, nombre: 'Agotado', tono: 'mal' },
  bajo: { orden: 1, nombre: 'Por agotarse', tono: 'alerta' },
  bien: { orden: 2, nombre: 'Disponible', tono: 'bien' },
};
export const nivelStock = (stock, minimo) => (Number(stock) <= 0 ? 'agotado' : Number(minimo) > 0 && Number(stock) <= Number(minimo) ? 'bajo' : 'bien');

/** +1 ingreso, −1 salida, 0 cualquier otro (p. ej. transferencia). */
export const signo = (tipo) => ({ INGRESO: 1, SALIDA: -1 }[String(tipo ?? '').toUpperCase()] ?? 0);

/** Petición GET que devuelve la lista o lanza un mensaje que se puede mostrar. */
export const traer = async (url, mensaje) => {
  let r;
  try {
    r = await fetch(url, { headers: { Accept: 'application/json' } });
  } catch {
    throw new Error('No se pudo conectar con el servidor.');
  }
  if (!r.ok) throw new Error(mensaje);
  return r.json();
};
