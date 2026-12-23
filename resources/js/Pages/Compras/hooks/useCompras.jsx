import { useCallback, useEffect, useMemo, useState } from 'react';
import { confirmar, toast } from '@/Components/kit';
import { pedir } from '@/Pages/Caja/utils/caja';
import { NOTA_CREDITO, conPermisoDeStock } from '../utils';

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
      texto: `Es de ${c.nombre_proveedor}. ${!c.mueve_stock ? 'No movió stock, así que el inventario no cambia.'
        : Number(c.tipo_documento) === NOTA_CREDITO ? 'Lo que salió con esta nota vuelve al stock.' : 'Lo que ingresó con esta compra se descuenta del stock.'}`,
      confirmar: 'Eliminar compra',
    });
    if (!si) return;
    const r = await conPermisoDeStock((permitir_negativo) => pedir(`/api/facturacion/${c.id}`, { metodo: 'DELETE', cuerpo: { permitir_negativo } }), { confirmar: 'Eliminar igual' });
    if (!r) return;
    if (!r.ok) { toast(r.mensaje, 'error'); if (r.status === 404) recargar(); return; }
    toast(r.data.message);
    recargar();
  };

  return { compras, cargando, error, recargar, eliminar };
};
