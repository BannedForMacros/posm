// Llamadas al servidor del punto de venta. Ninguna lanza excepción salvo getJson.
import { erroresServidor } from '@/Pages/Ventas/utils/venta';

const ESPERA_MAXIMA = 30000;
const SESION_VENCIDA = [401, 419];

export const getJson = async (url) => {
  const r = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!r.ok) throw Object.assign(new Error(`Error ${r.status}`), { status: r.status });
  return r.json();
};

const enviar = (metodo, url, cuerpo, extra) => fetch(url, {
  method: metodo,
  headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
  body: cuerpo && JSON.stringify(cuerpo),
  ...extra,
});

/** @returns {{ estado, errores: Object<string, string>, motivos: string[] }} `motivos`: lo que debe autorizar un administrador */
const invalido = (data) => ({
  estado: 'invalido', errores: erroresServidor(data), motivos: [data?.errors?.autorizacion ?? []].flat(), mensaje: data?.message,
});

/**
 * Envía la venta y clasifica la respuesta:
 * ok · invalido (el servidor la rechazó) · error (no se registró) · incierto (no hay cómo saberlo:
 * se cortó la conexión después de enviar, así que pudo quedar registrada).
 */
export const registrarVenta = async (payload) => {
  const control = new AbortController();
  const reloj = setTimeout(() => control.abort(), ESPERA_MAXIMA);
  try {
    const r = await enviar('POST', '/api/ventas', payload, { signal: control.signal });
    const data = await r.json().catch(() => null);
    if (r.ok) return data?.venta ? { estado: 'ok', venta: data.venta } : { estado: 'incierto' };
    if (r.status === 422) return invalido(data);
    if (SESION_VENCIDA.includes(r.status)) {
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

// ---- Ventas en espera y cotizaciones ----

const GUARDADAS = '/api/ventas-guardadas';

/** ok · invalido · no_existe (otra caja ya la cobró o la descartó) · error */
const pedirGuardada = async (metodo, url, cuerpo) => {
  try {
    const r = await enviar(metodo, url, cuerpo);
    const data = await r.json().catch(() => null);
    if (r.ok) return { estado: 'ok', datos: data };
    if (r.status === 422) return invalido(data);
    if (r.status === 404) return { estado: 'no_existe' };
    if (SESION_VENCIDA.includes(r.status)) return { estado: 'error', mensaje: 'Tu sesión venció. Recarga la página e ingresa de nuevo; los productos quedan guardados.' };
    return { estado: 'error', mensaje: `El servidor no pudo completar la operación (error ${r.status}). Vuelve a intentarlo.` };
  } catch {
    return { estado: 'error', mensaje: 'No hay conexión con el servidor. Vuelve a intentarlo.' };
  }
};

export const listarGuardadas = (tipo) => getJson(`${GUARDADAS}?tipo=${tipo}`);
export const leerGuardada = (id) => pedirGuardada('GET', `${GUARDADAS}/${id}`);
export const guardarGuardada = (id, cuerpo) => pedirGuardada(id ? 'PUT' : 'POST', id ? `${GUARDADAS}/${id}` : GUARDADAS, cuerpo);
export const descartarGuardada = (id) => pedirGuardada('DELETE', `${GUARDADAS}/${id}`);
