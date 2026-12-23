import { useCallback, useEffect, useRef, useState } from 'react';
import { CLIENTE_VACIO, cambiarLinea, leerGuardado, revalidarLineas, sumarLinea } from '../utils/pos';

const VACIO = { lineas: [], tipo: null, cliente: CLIENTE_VACIO, incierta: null, clave: null, descuento: null, guardada: null };
const claveTurno = (id) => `pos:carrito:${id}`;

const leer = (clave) => {
  try { return leerGuardado(localStorage.getItem(clave)); } catch { return null; }
};
const guardar = (clave, estado) => {
  try {
    if (estado) localStorage.setItem(clave, JSON.stringify(estado));
    else localStorage.removeItem(clave);
  } catch { /* sin almacenamiento, el carrito vive solo en memoria */ }
};

/**
 * Venta en curso, guardada por turno. `incierta`: total de un cobro que quedó sin respuesta;
 * `clave`: identifica ese cobro para que reintentarlo no lo duplique.
 * `descuento`: el de toda la venta. `guardada`: la venta en espera o cotización que se retomó. `turnoId`: undefined = aún no se sabe, null = sin turno.
 * Si el turno se cierra con productos en el carrito, pasan al siguiente turno que abra la cajera.
 */
export default function useCarrito({ turnoId, clavePendiente, catalogo, onAvisos }) {
  const [estado, setEstado] = useState(VACIO);
  const actual = useRef(VACIO);
  const cargadoDe = useRef(null);
  const avisar = useRef(onAvisos);
  avisar.current = onAvisos;

  // El ref se actualiza en el acto: dos lecturas seguidas del escáner parten del mismo carrito.
  const cambiar = useCallback((cambio) => {
    const nuevo = { ...actual.current, ...(typeof cambio === 'function' ? cambio(actual.current) : cambio) };
    actual.current = nuevo;
    setEstado(nuevo);
  }, []);

  // Al llegar un catálogo: recuperar lo guardado (solo la primera vez del turno) y ponerlo al día.
  useEffect(() => {
    if (!turnoId || !catalogo) return;
    let base = actual.current;
    if (cargadoDe.current !== turnoId) {
      if (!base.lineas.length) base = leer(claveTurno(turnoId)) ?? leer(clavePendiente) ?? base;
      if (cargadoDe.current) guardar(claveTurno(cargadoDe.current), null);
      guardar(clavePendiente, null);
      cargadoDe.current = turnoId;
    }
    if (!base.lineas.length) return;
    const { lineas, avisos } = revalidarLineas(base.lineas, catalogo);
    cambiar({ ...base, lineas });
    if (avisos.length) avisar.current?.(avisos);
  }, [turnoId, catalogo, clavePendiente, cambiar]);

  useEffect(() => {
    if (turnoId === null && estado.lineas.length) guardar(clavePendiente, estado);
    if (turnoId && cargadoDe.current === turnoId) guardar(claveTurno(turnoId), estado.lineas.length ? estado : null);
  }, [estado, turnoId, clavePendiente]);

  const sumar = useCallback((articulo, cantidad, precio) => cambiar((e) => ({ lineas: sumarLinea(e.lineas, articulo, cantidad, precio) })), [cambiar]);

  /** @param cambios { cantidad, precio, descuento } */
  const fijar = useCallback((cod, cambios) => cambiar((e) => ({
    lineas: e.lineas.map((l) => (l.articulo.codarticulo === cod ? cambiarLinea(l, cambios) : l)),
  })), [cambiar]);

  const quitar = useCallback((cod) => cambiar((e) => {
    const lineas = e.lineas.filter((l) => l.articulo.codarticulo !== cod);
    if (lineas.length) return { lineas };
    // Lo siguiente que se agregue es otra venta: no hereda el descuento ni la venta retomada.
    return e.guardada ? VACIO : { lineas, descuento: null };
  }), [cambiar]);

  const vaciar = useCallback(() => cambiar(VACIO), [cambiar]);

  return { ...estado, actual, cambiar, sumar, fijar, quitar, vaciar };
}
