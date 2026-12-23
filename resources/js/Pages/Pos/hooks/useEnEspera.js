import { useCallback, useEffect, useRef, useState } from 'react';
import { ESPERA } from '../utils/guardadas';
import { listarGuardadas } from '../utils/registrarVenta';

const CADA = 60000;

/** Cuántas ventas hay en espera en toda la empresa. Otra caja puede dejar o tomar una: se vuelve a mirar cada minuto. */
export default function useEnEspera(activo) {
  const [cantidad, setCantidad] = useState(0);
  const pedido = useRef(0);

  const refrescar = useCallback(async () => {
    const n = ++pedido.current;
    try {
      const lista = await listarGuardadas(ESPERA);
      if (n === pedido.current) setCantidad(lista.length);
    } catch { /* el número es una ayuda: si falla, se conserva el último */ }
  }, []);

  useEffect(() => {
    if (!activo) return undefined;
    const mirar = () => { if (!document.hidden) refrescar(); };
    mirar();
    const reloj = setInterval(mirar, CADA);
    document.addEventListener('visibilitychange', mirar);
    return () => {
      clearInterval(reloj);
      document.removeEventListener('visibilitychange', mirar);
    };
  }, [activo, refrescar]);

  return { cantidad, refrescar };
}
