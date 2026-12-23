// useArticulos.js — listado y baja de artículos de la empresa activa.
import { useCallback, useEffect, useState } from 'react';
import { confirmar, toast } from '@/Components/kit';

export const useArticulos = () => {
  const [articulos, setArticulos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchArticulos = useCallback(async () => {
    setError(null);
    try {
      const response = await fetch('/api/articulos-manage', { headers: { Accept: 'application/json' } });
      if (!response.ok) throw new Error('No se pudieron cargar los artículos.');
      const data = await response.json();
      setArticulos(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const eliminarArticulo = async (articulo) => {
    const si = await confirmar({
      titulo: '¿Eliminar el artículo?',
      texto: `${articulo.nombrearticulo} dejará de aparecer en esta lista y al vender. Las ventas ya hechas no cambian.`,
      confirmar: 'Eliminar artículo',
    });
    if (!si) return false;

    try {
      const response = await fetch(`/api/articulos-manage/${articulo.codarticulo}`, {
        method: 'DELETE',
        headers: { Accept: 'application/json' },
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'No se pudo eliminar el artículo.');
      setArticulos((prev) => prev.filter((a) => a.codarticulo !== articulo.codarticulo));
      toast('Artículo eliminado');
      return true;
    } catch (err) {
      toast(err.message, 'error');
      return false;
    }
  };

  useEffect(() => {
    fetchArticulos();
  }, [fetchArticulos]);

  return { articulos, loading, error, fetchArticulos, eliminarArticulo };
};
