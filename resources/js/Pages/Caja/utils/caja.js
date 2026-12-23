// Utilidades compartidas por Caja, Cajas y el POS: peticiones, fechas y montos.
import { limpiarPrecio } from '@/Pages/Ventas/utils/venta';
import { erroresDeServidor } from '@/Pages/ArticuloManage/utils/articulo';

/**
 * Petición JSON que nunca lanza. En los errores siempre trae algo que mostrar.
 * @returns {Promise<{ok:boolean, status:number, data:any, errores:Record<string,string>, mensaje:string}>}
 */
export const pedir = async (url, { metodo = 'GET', cuerpo } = {}) => {
  try {
    const r = await fetch(url, {
      method: metodo,
      headers: { Accept: 'application/json', ...(cuerpo ? { 'Content-Type': 'application/json' } : {}) },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
    });
    const data = await r.json().catch(() => null);
    if (r.ok && data !== null) return { ok: true, status: r.status, data, errores: {}, mensaje: '' };
    const vencida = r.status === 401 || r.status === 419;
    return {
      ok: false,
      status: r.status,
      data,
      errores: erroresDeServidor(data),
      mensaje: vencida
        ? 'Tu sesión venció. Recarga la página e ingresa otra vez.'
        : r.status >= 500 || !data?.message
          ? 'Algo falló en el servidor. Inténtalo otra vez.'
          : data.message,
    };
  } catch {
    return { ok: false, status: 0, data: null, errores: {}, mensaje: 'No hay conexión con el servidor. Revisa tu internet e inténtalo otra vez.' };
  }
};

export const redondear = (n) => Math.round(n * 100) / 100;

/** Texto del campo → número, o null si no se ha escrito un monto. Vacío NO es cero. */
export const leerMonto = (texto) => {
  const s = String(texto ?? '').trim();
  return s === '' || Number.isNaN(Number(s)) ? null : redondear(Number(s));
};

/** Número → texto del campo ("150", "150.50"). */
export const escribirMonto = (n) => limpiarPrecio(Number.isInteger(Number(n)) ? String(Number(n)) : Number(n).toFixed(2));

const horaDe = (f) => f.toLocaleTimeString('es-PE', { hour: 'numeric', minute: '2-digit' }).replace(/\s/g, '\u00a0'); // "a. m." no se parte en dos líneas
const fechaDe = (f) => f.toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' });

/** "23/12/2026 10:28 a. m." */
export const fechaHora = (iso) => (iso ? `${fechaDe(new Date(iso))} ${horaDe(new Date(iso))}` : '—');

/** "hoy a las 8:10 a. m." / "ayer a las 9:40 p. m." / "el 20/12/2026 a las 9:40 p. m." */
export const cuando = (iso) => {
  if (!iso) return '';
  const f = new Date(iso);
  const ayer = new Date();
  ayer.setDate(ayer.getDate() - 1);
  const dia = f.toDateString() === new Date().toDateString() ? 'hoy' : f.toDateString() === ayer.toDateString() ? 'ayer' : `el ${fechaDe(f)}`;
  return `${dia} a las ${horaDe(f)}`;
};

/** De cuándo a cuándo fue un turno, en dos partes: ["23/12/2026", "10:22 a. m. a 10:24 a. m."] */
export const tramo = (desde, hasta) => {
  if (!desde) return ['—', ''];
  const [d, h] = [new Date(desde), hasta ? new Date(hasta) : null];
  if (!h) return [fechaDe(d), `Desde ${horaDe(d)}`];
  return [fechaDe(d), `${horaDe(d)} a ${horaDe(h)}${d.toDateString() === h.toDateString() ? '' : ` del ${fechaDe(h).slice(0, 5)}`}`];
};

/** "2 h 10 min", "45 min": cuánto lleva abierto algo. */
export const hace = (iso) => {
  const min = Math.max(0, Math.floor((Date.now() - new Date(iso)) / 60000));
  if (min < 1) return 'menos de 1 min';
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} h${min % 60 ? ` ${min % 60} min` : ''}`;
  const dias = Math.floor(h / 24);
  return `${dias} ${dias === 1 ? 'día' : 'días'}`;
};

/** Quedó abierto de otro día. Un turno de noche que pasa la medianoche no cuenta: tienen que ser más de 12 horas. */
export const quedoAbierto = (iso, ahora = new Date()) => Boolean(iso) && new Date(iso).toDateString() !== ahora.toDateString() && ahora - new Date(iso) > 12 * 3600 * 1000;

export const imprimirTurno = (id) => window.open(`/caja/turnos/${id}/imprimir`);

/** En el celular el foco automático abre el teclado y tapa la pantalla: solo con mouse. */
export const conMouse = () => window.matchMedia?.('(pointer: fine)').matches ?? false;
