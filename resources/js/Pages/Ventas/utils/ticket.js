import { conMouse } from '@/Pages/Caja/utils/caja';
import { rutaVenta } from './ventas';

let marco = null;

/** Imprime sin salir de la página. En el celular se abre aparte: ahí un marco oculto imprime la página entera. */
const imprimir = (ruta, alFallar) => {
  if (!conMouse()) {
    window.open(ruta, '_blank');
    return;
  }
  marco?.remove();
  marco = document.createElement('iframe');
  marco.title = 'Ticket';
  marco.tabIndex = -1;
  marco.setAttribute('aria-hidden', 'true');
  // Con display:none algunos navegadores imprimen en blanco.
  marco.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
  marco.onload = ({ target }) => {
    let fallo = true; // sin conexión, el navegador pone su propia página de error
    try {
      fallo = !target.contentDocument.querySelector('[data-ticket]');
    } catch { /* página de otro origen */ }
    if (fallo) alFallar?.();
  };
  marco.src = ruta;
  document.body.appendChild(marco);
};

// Sin "ancho": el servidor usa el papel configurado en la caja.
export const imprimirVenta = (venta, { copia = false, alFallar } = {}) => imprimir(`/ventas/${rutaVenta(venta)}/ticket?auto=1${copia ? '&copia=1' : ''}`, alFallar);
export const imprimirDevolucion = (id, { alFallar } = {}) => imprimir(`/devoluciones/${id}/ticket?auto=1`, alFallar);
