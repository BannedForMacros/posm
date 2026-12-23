// Ventana para elegir uno de una lista (proveedor o artículo): se escribe, se baja con las flechas y Enter elige.
import React, { useEffect, useId, useRef, useState } from 'react';
import { AvisoError, Buscador, Esqueleto, Modal } from '@/Components/kit';
import { cn } from '@/lib/utils';

const MAXIMO = 60;

/**
 * @param filas   ya filtradas por `texto`
 * @param fila    (elemento) => contenido
 * @param clave   (elemento) => id
 * @param vacio   qué mostrar si no hay coincidencias
 * @param accion  botón junto al buscador
 */
const VentanaBuscar = ({ abierto, onCerrar, titulo, placeholder, texto, onTexto, filas, fila, clave, onElegir, cargando, error, onReintentar, vacio, accion, children }) => {
  const [marcado, setMarcado] = useState(0);
  const campo = useRef(null);
  const id = useId();
  const visibles = filas.slice(0, MAXIMO);
  useEffect(() => { setMarcado(0); }, [texto, abierto]);

  const mover = (n) => {
    const destino = Math.max(0, Math.min(visibles.length - 1, n));
    setMarcado(destino);
    document.getElementById(`${id}-${destino}`)?.scrollIntoView({ block: 'nearest' });
  };
  const teclas = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      mover(marcado + (e.key === 'ArrowDown' ? 1 : -1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (visibles[marcado]) onElegir(visibles[marcado]);
    }
  };

  return (
    <Modal abierto={abierto} onCerrar={onCerrar} titulo={titulo} initialFocus={campo} sinRelleno>
      <div className="sticky top-0 z-10 flex flex-col gap-2 border-b border-slate-200 bg-white px-5 py-4 sm:flex-row">
        <Buscador ref={campo} valor={texto} onCambio={onTexto} placeholder={placeholder} className="flex-1 sm:w-auto" onKeyDown={teclas} autoComplete="off" spellCheck={false}
          role="combobox" aria-expanded={visibles.length > 0} aria-controls={`${id}-lista`} aria-activedescendant={visibles.length ? `${id}-${marcado}` : undefined} />
        {accion}
      </div>
      <div className="min-h-[20rem]">
        {error ? <div className="p-5"><AvisoError onReintentar={onReintentar}>{error}</AvisoError></div>
          : cargando ? <div className="space-y-2 p-5" role="status" aria-label="Cargando">{[0, 1, 2, 3, 4].map((i) => <Esqueleto key={i} className="h-12" />)}</div>
            : visibles.length === 0 ? vacio : (
              <ul id={`${id}-lista`} role="listbox" aria-label={titulo} className="p-2">
                {visibles.map((x, i) => (
                  <li key={clave(x)} id={`${id}-${i}`} role="option" aria-selected={i === marcado} onClick={() => onElegir(x)} onMouseMove={() => i !== marcado && setMarcado(i)}
                    className={cn('flex min-h-[56px] cursor-pointer items-center gap-3 rounded-control px-3 py-2', i === marcado && 'bg-marca-50')}>
                    {fila(x)}
                  </li>
                ))}
              </ul>
            )}
        {!cargando && filas.length > MAXIMO && <p className="border-t border-slate-200 px-5 py-3 text-sm text-slate-600">Se muestran {MAXIMO} de {filas.length}. Escribe para encontrar el resto.</p>}
      </div>
      {children}
    </Modal>
  );
};

export default VentanaBuscar;
