import { useSyncExternalStore } from 'react';

const consulta = '(min-width: 768px)';
const suscribir = (avisar) => {
  const m = window.matchMedia(consulta);
  m.addEventListener('change', avisar);
  return () => m.removeEventListener('change', avisar);
};

/** true desde tableta: el carrito cabe al lado de los productos. */
export default function useEsAncho() {
  return useSyncExternalStore(suscribir, () => window.matchMedia(consulta).matches);
}
