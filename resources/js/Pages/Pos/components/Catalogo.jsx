// Búsqueda, familias y productos.
import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { PackageOpen, RefreshCw, ScanBarcode, Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { buscarEnCatalogo } from '@/Pages/Ventas/utils/venta';
import { MAS_VENDIDOS, TODOS, familiasDe, filtrarFamilia } from '../utils/pos';
import { Boton, foco } from './Dialogo';
import ProductoTile from './ProductoTile';

const PAGINA = 120;
const rejilla = 'grid grid-cols-[repeat(auto-fill,minmax(9.25rem,1fr))] gap-2.5 xl:grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))]';

const Vacio = ({ titulo, detalle, children }) => (
  <div className="flex h-full flex-col items-center justify-center gap-2 px-6 py-10 text-center">
    <PackageOpen className="h-10 w-10 text-slate-400" strokeWidth={1.5} />
    <p className="text-lg font-semibold text-slate-950">{titulo}</p>
    <p className="max-w-md text-[15px] text-slate-600">{detalle}</p>
    {children}
  </div>
);

const Catalogo = ({ catalogo, masVendidos, error, onReintentar, cantidades, venderSinStock, busqueda, onBusqueda, busquedaRef, onEnter, onAgregar }) => {
  const [elegido, setElegido] = useState(null); // null = el grupo inicial
  const [limite, setLimite] = useState(PAGINA);
  const lista = useRef(null);
  const texto = useDeferredValue(busqueda.trim());

  const grupos = useMemo(() => [
    ...(masVendidos.length ? [{ id: MAS_VENDIDOS, nombre: 'Más vendidos' }] : []),
    { id: TODOS, nombre: 'Todos' },
    ...familiasDe(catalogo ?? []),
  ], [catalogo, masVendidos]);
  const grupo = grupos.some((g) => g.id === elegido) ? elegido : grupos[0].id;

  const visibles = useMemo(() => {
    if (!catalogo) return [];
    return texto ? buscarEnCatalogo(catalogo, texto, Infinity) : filtrarFamilia(catalogo, grupo, masVendidos);
  }, [catalogo, texto, grupo, masVendidos]);

  useEffect(() => {
    setLimite(PAGINA);
    lista.current?.scrollTo(0, 0);
  }, [texto, grupo]);

  return (
    <section aria-label="Productos" className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="shrink-0 space-y-2.5 px-3 pt-3 sm:px-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" />
          <input
            ref={busquedaRef}
            type="text"
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            aria-label="Buscar producto por nombre, código o código de barras"
            placeholder="Busca o escanea un producto"
            value={busqueda}
            onChange={(e) => onBusqueda(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.repeat) { e.preventDefault(); onEnter(e.nativeEvent); } }}
            className="h-12 w-full rounded-xl border border-slate-300 bg-white pl-11 pr-20 text-base text-slate-950 placeholder:text-slate-500 focus:border-marca-500 focus:outline-none focus:ring-[3px] focus:ring-marca-500/20"
          />
          {busqueda ? (
            <button
              type="button"
              aria-label="Borrar búsqueda"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onBusqueda('')}
              className={cn('absolute right-0.5 top-0.5 flex h-11 w-11 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100', foco)}
            >
              <X className="h-5 w-5" />
            </button>
          ) : (
            <span className="pointer-events-none absolute right-3.5 top-1/2 flex -translate-y-1/2 items-center gap-2 text-sm text-slate-500">
              <kbd className="hidden font-sans lg:inline">F2</kbd><ScanBarcode className="h-5 w-5" />
            </span>
          )}
        </div>

        {catalogo?.length > 0 && (
          <div className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-2.5 [scrollbar-width:none] sm:-mx-4 sm:px-4 [&::-webkit-scrollbar]:hidden" role="group" aria-label="Familias">
            {grupos.map((g) => {
              const activo = !texto && g.id === grupo;
              return (
                <button
                  key={g.id}
                  type="button"
                  aria-pressed={activo}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => { onBusqueda(''); setElegido(g.id); }}
                  className={cn(
                    'h-11 shrink-0 whitespace-nowrap rounded-control border px-4 text-[15px] font-semibold transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-slate-950',
                    activo ? 'border-tinta-900 bg-tinta-900 text-white' : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:text-slate-950'
                  )}
                >
                  {g.nombre}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div
        ref={lista}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-4 pt-1 sm:px-4"
        onScroll={(e) => {
          const { scrollHeight, scrollTop, clientHeight } = e.currentTarget;
          if (limite < visibles.length && scrollHeight - scrollTop - clientHeight < 600) setLimite((n) => n + PAGINA);
        }}
      >
        {!catalogo && error ? (
          <Vacio titulo="No se pudieron cargar los productos" detalle="Revisa la conexión y vuelve a intentarlo.">
            <Boton onClick={onReintentar} className="mt-2"><RefreshCw className="h-5 w-5" /> Reintentar</Boton>
          </Vacio>
        ) : !catalogo ? (
          <div className={cn(rejilla, 'pt-2')} aria-busy="true" aria-label="Cargando productos">
            {Array.from({ length: 24 }).map((_, i) => <div key={i} className="h-[11rem] rounded-xl bg-slate-200 motion-safe:animate-pulse" />)}
          </div>
        ) : catalogo.length === 0 ? (
          <Vacio titulo="Todavía no hay productos" detalle="Los artículos activos de la empresa aparecen aquí apenas se registran." />
        ) : visibles.length === 0 ? (
          <Vacio titulo={`Nada coincide con “${texto}”`} detalle="Prueba con otra parte del nombre o con el código.">
            <Boton variante="secundario" onClick={() => onBusqueda('')} className="mt-2">Ver productos</Boton>
          </Vacio>
        ) : (
          <div className={rejilla}>
            {visibles.slice(0, limite).map((a) => (
              <ProductoTile
                key={a.codarticulo}
                articulo={a}
                enCarrito={cantidades.get(a.codarticulo) ?? 0}
                bloqueado={!venderSinStock && a.stock !== null && a.stock <= 0}
                sinControl={venderSinStock}
                onAgregar={onAgregar}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

export default Catalogo;
