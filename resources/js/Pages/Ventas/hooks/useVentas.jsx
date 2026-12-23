// resources/js/Pages/Ventas/hooks/useVentas.jsx
import { useCallback, useEffect, useState } from 'react';
import { pedir } from '@/Pages/Caja/utils/caja';
import { claveVenta } from '../utils/ventas';

/** Ventas de la empresa, las más recientes primero, con lo devuelto de cada una en `devuelto`. */
export function useVentas() {
  const [ventas, setVentas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadVentas = useCallback(async () => {
    const [lista, devueltas] = await Promise.all([pedir('/api/ventas'), pedir('/api/ventas/devueltas')]);
    const fallo = [lista, devueltas].find((r) => !r.ok);
    setError(fallo ? fallo.mensaje : '');
    if (!fallo) {
      const orden = (v) => `${v.FEMI_VENTA ?? ''} ${v.fec_crea ?? ''}`;
      setVentas(lista.data.map((v) => ({ ...v, clave: claveVenta(v), devuelto: devueltas.data[claveVenta(v)] })).sort((a, b) => orden(b).localeCompare(orden(a))));
    }
    setLoading(false);
  }, []);

  useEffect(() => { loadVentas(); }, [loadVentas]);

  return { ventas, loading, error, loadVentas };
}
