let marco = null;

/** En el celular un marco oculto imprime la página entera: el ticket se abre aparte. */
export const esCelular = () => /Android|iPhone|iPad|iPod/.test(navigator.userAgent)
  || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/**
 * Imprime el ticket sin salir del punto de venta.
 * @param copia     sale marcado como copia
 * @param alCargar  el ticket cargó (para devolver el foco al lector)
 * @param alFallar  no se pudo obtener el ticket
 */
export const imprimirTicket = ({ cod_documento: cod, serie, numero }, { ancho, copia = false, alCargar, alFallar }) => {
  const ruta = `/ventas/${[cod, serie, numero].map(encodeURIComponent).join('/')}/ticket?ancho=${ancho === 58 ? 58 : 80}&auto=1${copia ? '&copia=1' : ''}`;
  if (esCelular()) {
    if (!window.open(ruta, '_blank')) alFallar?.();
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
    alCargar?.();
  };
  marco.src = ruta;
  document.body.appendChild(marco);
};

/** Abre la cotización lista para imprimir. @returns false si el navegador bloqueó la pestaña */
export const abrirCotizacion = (id) => {
  const hoja = window.open(`/cotizaciones/${id}/imprimir`, '_blank');
  if (hoja) hoja.opener = null;
  return Boolean(hoja);
};
