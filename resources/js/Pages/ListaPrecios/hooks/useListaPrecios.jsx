// Listas de precios de la empresa y el detalle de la que se está viendo.
import { useCallback, useEffect, useRef, useState } from 'react';
import { confirmar, toast } from '@/Components/kit';

const pedir = async (url, opciones = {}) => {
  let r;
  try {
    r = await fetch(url, { ...opciones, headers: { Accept: 'application/json', ...(opciones.body && { 'Content-Type': 'application/json' }) } });
  } catch {
    throw new Error('No se pudo conectar con el servidor.');
  }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.message || data.error || `El servidor respondió con el error ${r.status}.`);
  return data;
};

export const cargarDetalle = async (id) => (await pedir(`/api/listaprecios/detalle/${id}`)).detalle ?? [];
export const crearLista = (nombre, detalle) => pedir('/api/listaprecios', { method: 'POST', body: JSON.stringify({ nombre, detalle }) });
export const guardarPrecios = (id, cambios) => pedir(`/api/listaprecios/detalle/${id}`, { method: 'PUT', body: JSON.stringify(cambios) });

export function useListaPrecios() {
  const [listas, setListas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadListas = useCallback(async () => {
    setError('');
    try {
      const data = await pedir('/api/listaprecios');
      setListas(Array.isArray(data) ? data : []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadListas(); }, [loadListas]);

  const desactivarLista = async (lista) => {
    const si = await confirmar({
      titulo: '¿Desactivar la lista?',
      texto: `“${lista.nombre}” quedará guardada como inactiva. Las ventas ya hechas no cambian.`,
      confirmar: 'Desactivar lista',
    });
    if (!si) return;
    try {
      await pedir(`/api/listaprecios/desactivar/${lista.id}`, { method: 'PUT' });
      toast('Lista desactivada');
      loadListas();
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  return { listas, loading, error, desactivarLista, loadListas };
}

export function useDetalleLista(id) {
  const [detalle, setDetalle] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const turno = useRef(0);

  const recargar = useCallback(async () => {
    if (!id) return;
    const mio = ++turno.current; // si se cambia de lista a mitad de carga, gana la última
    setCargando(true);
    setError('');
    try {
      const filas = await cargarDetalle(id);
      if (mio === turno.current) setDetalle(filas);
    } catch (e) {
      if (mio === turno.current) { setDetalle([]); setError(e.message); }
    } finally {
      if (mio === turno.current) setCargando(false);
    }
  }, [id]);

  useEffect(() => { recargar(); }, [recargar]);
  return { detalle, cargando, error, recargar };
}
