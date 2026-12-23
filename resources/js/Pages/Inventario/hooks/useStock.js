// Stock por almacén y artículo, con su mínimo: el del almacén si se definió; si no, el del artículo.
import { useCallback, useEffect, useState } from 'react';
import { nivelStock, traer } from '../utils/stock';

export const useAlmacenes = () => {
  const [almacenes, setAlmacenes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const recargar = useCallback(async () => {
    setError('');
    try {
      const data = await traer('/api/almacenes', 'No se pudieron cargar los almacenes.');
      setAlmacenes(Array.isArray(data) ? data : []);
    } catch (e) {
      setError(e.message);
    } finally {
      setCargando(false);
    }
  }, []);
  useEffect(() => { recargar(); }, [recargar]);
  return { almacenes, cargando, error, recargar };
};

export const useStock = () => {
  const [filas, setFilas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  const recargar = useCallback(async () => {
    setError('');
    try {
      const [inventario, minimos] = await Promise.all([
        traer('/api/inventario', 'No se pudo cargar el stock.'),
        // Sin estos mínimos la pantalla igual sirve: se usan los del artículo.
        traer('/api/inventario-inicial?almacen_id=0', '').catch(() => []),
      ]);
      const porAlmacen = new Map(minimos.filter((m) => m.almacen_id).map((m) => [`${m.almacen_id}-${m.codarticulo}`, Number(m.stock_minimo) || 0]));
      setFilas(inventario.map((i) => {
        const minimo = porAlmacen.get(`${i.almacen_id}-${i.cod_articulo}`) || Number(i.articulo?.stockminimo) || 0;
        const articulo = i.articulo ?? { codarticulo: i.cod_articulo, nombrearticulo: `Artículo ${i.cod_articulo}` };
        return { ...i, articulo, minimo, nivel: nivelStock(i.stock, minimo) };
      }));
    } catch (e) {
      setError(e.message);
    } finally {
      setCargando(false);
    }
  }, []);
  useEffect(() => { recargar(); }, [recargar]);
  return { filas, cargando, error, recargar };
};
