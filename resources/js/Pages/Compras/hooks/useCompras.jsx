import { useCallback, useEffect, useMemo, useState } from 'react';
import { confirmar, toast } from '@/Components/kit';
import { pedir } from '@/Pages/Caja/utils/caja';

/** Lee una lista del servidor. `recargar` no vuelve a mostrar el esqueleto. */
export const useLista = (url, activo = true) => {
  const [datos, setDatos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  const recargar = useCallback(async () => {
    const r = await pedir(url);
    setError(r.ok ? '' : r.mensaje);
    if (r.ok) setDatos(Array.isArray(r.data) ? r.data : []);
    setCargando(false);
  }, [url]);
  useEffect(() => { if (activo) recargar(); }, [activo, recargar]);

  return { datos, cargando, error, recargar };
};

/** Artículos por código interno: nombre completo, código visible y foto de cada línea de la compra. */
export const useCatalogo = (activo) => {
  const lista = useLista('/api/articulos-manage', activo);
  const porCodigo = useMemo(() => new Map(lista.datos.map((a) => [String(a.codarticulo), a])), [lista.datos]);
  return { ...lista, porCodigo };
};

export const useCompras = () => {
  const { datos: compras, cargando, error, recargar } = useLista('/api/facturacion');

  const eliminar = async (c) => {
    const si = await confirmar({
      titulo: `¿Eliminar la compra ${c.num_serie}-${c.num_documento}?`,
      texto: `Es de ${c.nombre_proveedor}. Dejará de aparecer en la lista, pero el stock que ya ingresó no se descuenta.`,
      confirmar: 'Eliminar compra',
    });
    if (!si) return;
    const r = await pedir(`/api/facturacion/${c.id}`, { metodo: 'DELETE' });
    if (!r.ok) { toast(r.mensaje, 'error'); return; }
    toast('Compra eliminada');
    recargar();
  };

  return { compras, cargando, error, recargar, eliminar };
};
