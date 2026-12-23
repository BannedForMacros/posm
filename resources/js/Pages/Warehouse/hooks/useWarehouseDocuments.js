// Documentos de almacén de la empresa, del más reciente al más antiguo.
import { useCallback, useEffect, useState } from 'react';
import { traer } from '@/Pages/Inventario/utils/stock';

export function useWarehouseDocuments() {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const recargar = useCallback(async () => {
    setError('');
    try {
      const data = await traer('/api/warehouse-documents', 'No se pudieron cargar los documentos de almacén.');
      setDocuments(Array.isArray(data) ? data : []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { recargar(); }, [recargar]);

  return { documents, loading, error, recargar };
}
