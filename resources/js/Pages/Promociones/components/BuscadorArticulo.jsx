// Elige un artículo buscándolo en el servidor: sirve igual con 20 artículos que con 20 mil.
import React, { useEffect, useId, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { Boton, TextoError, claseInput } from '@/Components/kit';
import { cn } from '@/lib/utils';
import { formatoSoles } from '@/Pages/Ventas/utils/venta';
import { pedir } from '@/Pages/Caja/utils/caja';
import { FotoArticulo } from '@/Pages/Compras/components/Lista';

const BuscadorArticulo = ({ articulo, error, onElegir }) => {
  const [texto, setTexto] = useState('');
  const [resultado, setResultado] = useState({ estado: 'nada', filas: [] }); // nada | buscando | listo | error
  const [marcado, setMarcado] = useState(0);
  const id = useId();
  const inputRef = useRef(null);
  const cambiando = useRef(false);

  useEffect(() => {
    if (!texto.trim()) {
      setResultado({ estado: 'nada', filas: [] });
      return undefined;
    }
    let vigente = true;
    setResultado((r) => ({ ...r, estado: 'buscando' }));
    const reloj = setTimeout(async () => {
      const r = await pedir(`/api/promociones/articulos?buscar=${encodeURIComponent(texto.trim())}`);
      if (!vigente) return; // ya escribió otra cosa
      setResultado(r.ok ? { estado: 'listo', filas: r.data } : { estado: 'error', filas: [], mensaje: r.mensaje });
      setMarcado(0);
    }, 250);
    return () => { vigente = false; clearTimeout(reloj); };
  }, [texto]);

  useEffect(() => {
    if (!articulo && cambiando.current) inputRef.current?.focus();
    cambiando.current = false;
  }, [articulo]);

  const elegir = (a) => { onElegir(a); setTexto(''); };
  const { estado, filas } = resultado;

  const teclas = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault(); // Enter elige; no guarda la promoción a medias
      if (estado === 'listo' && filas[marcado]) elegir(filas[marcado]);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const n = Math.max(0, Math.min(filas.length - 1, marcado + (e.key === 'ArrowDown' ? 1 : -1)));
      setMarcado(n);
      document.getElementById(`${id}-${n}`)?.scrollIntoView({ block: 'nearest' });
    }
  };

  if (articulo) {
    return (
      <div>
        <p className="text-sm font-medium text-slate-800">Artículo</p>
        <div className="mt-1.5 flex items-center gap-3 rounded-control border border-slate-300 p-2.5">
          <FotoArticulo nombre={articulo.nombre} className="h-11 w-11" />
          <div className="min-w-0 flex-1">
            <p className="break-words font-semibold leading-snug text-slate-950">{articulo.nombre}</p>
            <p className="text-sm text-slate-600">{articulo.codigo ? `Código ${articulo.codigo}, ` : ''}{articulo.precio > 0 ? `precio normal ${formatoSoles(articulo.precio)}` : 'aún sin precio'}</p>
          </div>
          <Boton tamano="sm" className="shrink-0" onClick={() => { cambiando.current = true; onElegir(null); }}>Cambiar</Boton>
        </div>
        <TextoError>{error}</TextoError>
      </div>
    );
  }

  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium text-slate-800">Artículo</label>
      <div className="relative mt-1.5">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-500" aria-hidden="true" />
        <input ref={inputRef} id={id} type="search" value={texto} autoComplete="off" role="combobox" aria-expanded={filas.length > 0}
          aria-controls={`${id}-lista`} aria-activedescendant={filas.length ? `${id}-${marcado}` : undefined} aria-invalid={Boolean(error)}
          placeholder="Nombre, código o código de barras" className={claseInput(error, 'mt-0 pl-10')}
          onChange={(e) => setTexto(e.target.value)} onKeyDown={teclas} />
      </div>
      <TextoError>{error}</TextoError>
      <div role="status" className="text-sm text-slate-600">
        {estado === 'buscando' && filas.length === 0 && <p className="py-3">Buscando…</p>}
        {estado === 'listo' && filas.length === 0 && <p className="py-3">Ningún artículo activo coincide con “{texto.trim()}”.</p>}
        {estado === 'error' && <p className="py-3 text-red-700">{resultado.mensaje}</p>}
      </div>
      {filas.length > 0 && (
        <>
          <ul id={`${id}-lista`} role="listbox" aria-label="Artículos encontrados"
            className={cn('mt-2 max-h-64 overflow-y-auto rounded-control border border-slate-300 p-1 transition-opacity duration-150', estado === 'buscando' && 'opacity-60')}>
            {filas.map((a, i) => (
              <li key={a.codarticulo} id={`${id}-${i}`} role="option" aria-selected={i === marcado} onClick={() => elegir(a)} onMouseMove={() => setMarcado(i)}
                className={cn('flex min-h-[52px] cursor-pointer items-center gap-3 rounded-lg px-2.5 py-1.5', i === marcado && 'bg-marca-50')}>
                <FotoArticulo nombre={a.nombre} className="h-9 w-9" />
                <span className="min-w-0 flex-1">
                  <span className="block break-words font-medium text-slate-950">{a.nombre}</span>
                  <span className="block text-sm text-slate-600">Código {a.codigo ?? a.codarticulo}</span>
                </span>
                <span className="shrink-0 whitespace-nowrap tabular-nums text-slate-700">{a.precio > 0 ? formatoSoles(a.precio) : 'Sin precio'}</span>
              </li>
            ))}
          </ul>
          {filas.length === 20 && <p className="mt-1.5 text-sm text-slate-600">Se muestran los primeros 20. Escribe más para encontrarlo.</p>}
        </>
      )}
    </div>
  );
};

export default BuscadorArticulo;
