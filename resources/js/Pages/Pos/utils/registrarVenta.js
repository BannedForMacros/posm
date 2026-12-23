import { erroresServidor } from '@/Pages/Ventas/utils/venta';

const ESPERA_MAXIMA = 30000;

export const getJson = async (url) => {
  const r = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!r.ok) throw new Error(`Error ${r.status}`);
  return r.json();
};

/**
 * Envía la venta y clasifica la respuesta:
 * ok · invalido (el servidor la rechazó) · error (no se registró) · incierto (no hay cómo saberlo:
 * se cortó la conexión después de enviar, así que pudo quedar registrada).
 */
export const registrarVenta = async (payload) => {
  const control = new AbortController();
  const reloj = setTimeout(() => control.abort(), ESPERA_MAXIMA);
  try {
    const r = await fetch('/api/ventas', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: control.signal,
    });
    const data = await r.json().catch(() => null);
    if (r.ok) return data?.venta ? { estado: 'ok', venta: data.venta } : { estado: 'incierto' };
    if (r.status === 422) return { estado: 'invalido', errores: erroresServidor(data), mensaje: data?.message };
    if (r.status === 401 || r.status === 419) {
      return { estado: 'error', mensaje: 'Tu sesión venció y la venta no se registró. Recarga la página e ingresa de nuevo; los productos quedan guardados.' };
    }
    if ([408, 502, 503, 504].includes(r.status)) return { estado: 'incierto' };
    return { estado: 'error', mensaje: `El servidor no pudo registrar la venta (error ${r.status}). Vuelve a intentarlo.` };
  } catch {
    return { estado: 'incierto' };
  } finally {
    clearTimeout(reloj);
  }
};
