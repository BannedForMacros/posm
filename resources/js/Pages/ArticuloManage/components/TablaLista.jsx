// <Tabla> del kit sin que `right`, `minWidth` y otras opciones de columna terminen como atributos del HTML
// (la librería las reenvía al DOM y React lo advierte en la consola).
import React, { useSyncExternalStore } from 'react';
import { StyleSheetManager } from 'styled-components';
import { Acciones, Tabla } from '@/Components/kit';

const SOLO_ESTILO = new Set(['right', 'center', 'minWidth', 'maxWidth', 'grow', 'button', 'compact', 'wrap', 'allowOverflow', 'hide']);
const pasar = (prop, destino) => typeof destino !== 'string' || !SOLO_ESTILO.has(prop);

/**
 * `onAbrir(fila)`: toda la fila se puede tocar. La tabla de la librería solo atiende el espacio vacío de la celda,
 * no su texto; aquí se escucha la fila completa, salvo sus botones. Deja siempre además un botón con nombre para el teclado.
 */
const TablaLista = ({ onAbrir, ...props }) => {
  const abrir = (e) => {
    if (e.target.closest('button, a, input, select, label')) return;
    const id = e.target.closest('.rdt_TableRow')?.id.replace(/^row-/, '');
    const fila = id && props.datos.find((f) => String(f[props.keyField ?? 'id']) === id);
    if (fila) onAbrir(fila);
  };
  return (
    <StyleSheetManager shouldForwardProp={pasar}>
      {onAbrir ? <div onClick={abrir}><Tabla {...props} pointerOnHover /></div> : <Tabla {...props} />}
    </StyleSheetManager>
  );
};
export default TablaLista;

// Con el menú abierto, una tabla de muchas columnas recién respira desde aquí; por debajo la fila se lee como tarjeta.
const consulta = typeof window === 'undefined' ? null : window.matchMedia('(min-width: 1200px)');
const escuchar = (avisar) => { consulta.addEventListener('change', avisar); return () => consulta.removeEventListener('change', avisar); };
export const useTablaAncha = () => useSyncExternalStore(escuchar, () => consulta.matches, () => true);

/** Columna final con `cantidad` botones de ícono, del ancho justo para que encabezado y celdas coincidan. */
export const columnaAcciones = (cantidad, celda) => ({
  name: '',
  width: `${cantidad * 40 + 32}px`,
  cell: (fila) => <Acciones>{celda(fila)}</Acciones>,
});
