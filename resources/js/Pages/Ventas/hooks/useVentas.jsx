// resources/js/Pages/Ventas/hooks/useVentas.jsx
import { useState, useEffect } from 'react';

export function useVentas() {
  const [ventas, setVentas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Cargar ventas
  const loadVentas = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/ventas', {
        headers: { 'Accept': 'application/json' },
      });
      if (!res.ok) throw new Error(`Error ${res.status}`);
      const data = await res.json();
      // El servidor no garantiza el orden: las más recientes van en la primera página.
      const clave = (v) => `${v.FEMI_VENTA ?? ''} ${v.fec_crea ?? ''}`;
      setVentas((Array.isArray(data) ? data : []).sort((a, b) => clave(b).localeCompare(clave(a))));
    } catch (err) {
      console.error('Error al cargar ventas:', err);
      setError('No se pudieron cargar las ventas.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVentas();
  }, []);

  return {
    ventas,
    loading,
    error,
    loadVentas,
  };
}
