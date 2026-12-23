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

export const fechaHora = (iso) => (iso
  ? new Date(iso).toLocaleString('es-PE', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' })
  : '—');

/** "hoy a las 08:10" / "ayer a las 21:40" / "el 20/12 a las 21:40" */
export const cuando = (iso) => {
  if (!iso) return '';
  const f = new Date(iso);
  const hora = f.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' });
  const ayer = new Date();
  ayer.setDate(ayer.getDate() - 1);
  if (f.toDateString() === new Date().toDateString()) return `hoy a las ${hora}`;
  if (f.toDateString() === ayer.toDateString()) return `ayer a las ${hora}`;
  return `el ${f.toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit' })} a las ${hora}`;
};

export const imprimirTurno = (id) => window.open(`/caja/turnos/${id}/imprimir`);

/** En el celular el foco automático abre el teclado y tapa la pantalla: solo con mouse. */
export const conMouse = () => window.matchMedia?.('(pointer: fine)').matches ?? false;
