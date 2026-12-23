import { useCallback, useEffect, useRef, useState } from 'react';
import { codigosMasVendidos } from '../utils/pos';
import { getJson } from '../utils/registrarVenta';

/** Productos de la caja. `catalogo` es null hasta la primera carga. */
export default function useCatalogo({ turnoId, almacenId, listaId }) {
  const [catalogo, setCatalogo] = useState(null);
  const [masVendidos, setMasVendidos] = useState([]);
  const [error, setError] = useState(false);
  const pedido = useRef(0);
  const primera = useRef(true);

  /** @returns true si se pudo leer */
  const recargar = useCallback(async () => {
    if (!turnoId || !almacenId) return false;
    const n = ++pedido.current;
    setError(false);
    try {
      const datos = await getJson(`/api/ventas/catalogo?lista_precios_id=${listaId ?? ''}&almacen_id=${almacenId}`);
      if (n !== pedido.current) return true;
      // El orden se fija al empezar: si cambiara tras cada venta, los productos saltarían de sitio.
      if (primera.current) {
        setMasVendidos(codigosMasVendidos(datos));
        primera.current = false;
      }
      setCatalogo(datos);
      return true;
    } catch {
      if (n === pedido.current) setError(true);
      return false;
    }
  }, [turnoId, almacenId, listaId]);

  useEffect(() => {
    primera.current = true;
    pedido.current += 1;
    setCatalogo(null);
    recargar();
  }, [recargar]);

  /** Descuenta lo vendido al instante; `recargar` trae después el stock real. */
  const descontar = useCallback((lineas) => {
    const vendido = new Map(lineas.map((l) => [l.articulo.codarticulo, l.cantidad]));
    setCatalogo((c) => c?.map((a) => (vendido.has(a.codarticulo) && a.stock !== null
      ? { ...a, stock: Math.round((a.stock - vendido.get(a.codarticulo)) * 10000) / 10000 } : a)));
  }, []);

  return { catalogo, masVendidos, error, recargar, descontar };
}
