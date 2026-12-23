import { useCallback, useEffect, useRef } from 'react';

const PAUSA_LECTOR = 50; // ms entre teclas: nadie escribe así de rápido, un lector sí.
const LARGO_MINIMO = 6;
const esEditable = (el) => el instanceof HTMLElement && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));

/**
 * Atajos y lector de código de barras. Lo que se teclea sin un campo activo va a la búsqueda.
 * @param acciones { F2, F4, F6, F8, F9, Escape, Enter } — Enter solo si no hay nada enfocado
 * @param bloqueado hay un diálogo abierto: solo se anulan las teclas F del navegador
 * @returns tomarLectura(e): código leído por el escáner si el Enter cierra una ráfaga, o null
 */
export default function useTecladoGlobal({ activo, bloqueado, busquedaRef, acciones }) {
  const ref = useRef({});
  ref.current = { activo, bloqueado, acciones };
  const rafaga = useRef({ texto: '', ultima: 0 });

  useEffect(() => {
    const alPulsar = (e) => {
      const { activo: on, bloqueado: dialogo, acciones: acc } = ref.current;
      if (!on || e.isComposing) return;
      if (/^F\d+$/.test(e.key) && acc[e.key] && !e.altKey && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        if (!dialogo && !e.repeat) acc[e.key]?.();
        return;
      }
      if (dialogo || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape') {
        if (e.target.closest?.('[role=menu]')) return; // solo cierra el menú
        acc.Escape?.();
        return;
      }
      if (e.key.length === 1) {
        const r = rafaga.current;
        r.texto = e.timeStamp - r.ultima <= PAUSA_LECTOR ? r.texto + e.key : e.key;
        r.ultima = e.timeStamp;
        // El espacio sigue activando el botón enfocado.
        if (!esEditable(e.target) && e.key !== ' ' && busquedaRef.current) {
          busquedaRef.current.focus();
          busquedaRef.current.select();
        }
        return;
      }
      if (e.key === 'Enter' && !e.repeat && (e.target === document.body || e.target === document.documentElement)) acc.Enter?.();
    };
    window.addEventListener('keydown', alPulsar, true);
    return () => window.removeEventListener('keydown', alPulsar, true);
  }, [busquedaRef]);

  return useCallback((e) => {
    const { texto, ultima } = rafaga.current;
    rafaga.current = { texto: '', ultima: 0 };
    return texto.length >= LARGO_MINIMO && e.timeStamp - ultima <= PAUSA_LECTOR * 2 ? texto : null;
  }, []);
}
