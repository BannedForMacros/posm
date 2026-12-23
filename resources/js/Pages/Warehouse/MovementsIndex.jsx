// Movimientos: a la izquierda los artículos, a la derecha la historia del elegido.
import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRightLeft, SearchX } from 'lucide-react';
import { AvisoError, Boton, Buscador, Esqueleto, Pagina, Selector, Tarjeta, Vacio } from '@/Components/kit';
import { foco } from '@/Components/kit/base';
import { cn } from '@/lib/utils';
import { CeldaArticulo, Miniatura, urlFoto } from '@/Pages/ArticuloManage/components/FotoArticulo';
import { cantidad, codigoVisible, coincideArticulo, nombresFamilia, unidadDe, useFamiliasCatalogo, useUnidadesMedida } from '@/Pages/ArticuloManage/utils/articulo';
import { useAlmacenes, useStock } from '@/Pages/Inventario/hooks/useStock';
import Kardex from './components/Kardex';
import ViewDocModal from './components/ViewDocModal';

const TOPE = 100; // filas dibujadas a la vez; para el resto, el buscador

export default function MovementsIndex() {
  const { filas, cargando, error, recargar } = useStock();
  const { almacenes } = useAlmacenes();
  const { familias } = useFamiliasCatalogo();
  const { unidades } = useUnidadesMedida();
  const [almacen, setAlmacen] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [elegido, setElegido] = useState(null); // id de la fila de stock
  const [enCelular, setEnCelular] = useState(false); // en pantallas chicas: true = se ve la historia, no la lista
  const [documento, setDocumento] = useState({ abierto: false, doc: null });
  const varios = almacenes.length > 1;

  // Arriba lo que se movió hace poco: es lo que casi siempre se viene a revisar.
  const lista = useMemo(
    () => filas.filter((f) => (!almacen || f.almacen_id === Number(almacen)) && coincideArticulo(f.articulo, busqueda))
      .sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)) || a.articulo.nombrearticulo.localeCompare(b.articulo.nombrearticulo, 'es')),
    [filas, almacen, busqueda]
  );
  useEffect(() => { if (elegido === null && lista.length) setElegido(lista[0].id); }, [lista, elegido]);

  const fila = filas.find((f) => f.id === elegido);
  const familiaDe = (f) => nombresFamilia(familias, f.articulo).familia;
  const elegir = (f) => { setElegido(f.id); setEnCelular(true); window.scrollTo({ top: 0 }); };

  return (
    <Pagina titulo="Kardex" descripcion="Todo lo que entró y salió de cada artículo, con el saldo después de cada movimiento.">
      <AvisoError onReintentar={recargar}>{error}</AvisoError>

      {!cargando && !error && !filas.length ? (
        <Tarjeta>
          <Vacio icono={ArrowRightLeft} titulo="Aún no hay artículos con stock" detalle="Pon el stock inicial o registra una compra; desde ahí cada venta y cada ingreso quedará anotado aquí.">
            <Boton variante="primario" href="/inventario-inicial">Poner stock inicial</Boton>
          </Vacio>
        </Tarjeta>
      ) : !error && (
        <div className="grid items-start gap-5 lg:grid-cols-[340px_minmax(0,1fr)] xl:grid-cols-[380px_minmax(0,1fr)]">
          <Tarjeta sinRelleno className={cn('overflow-hidden lg:sticky lg:top-20', enCelular && 'max-lg:hidden')}>
            <div className="flex flex-col gap-2 border-b border-slate-200 p-4">
              <Buscador valor={busqueda} onCambio={setBusqueda} placeholder="Buscar artículo" className="sm:w-full" />
              {varios && (
                <Selector valor={almacen} onCambio={setAlmacen} aria-label="Almacén" className="w-full">
                  <option value="">Todos los almacenes</option>
                  {almacenes.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
                </Selector>
              )}
            </div>
            {cargando ? (
              <div className="space-y-3 p-4" role="status" aria-label="Cargando">{Array.from({ length: 7 }).map((_, i) => <Esqueleto key={i} className="h-12" />)}</div>
            ) : lista.length ? (
              <ul className="barra-fina max-h-[calc(100dvh-13rem)] overflow-y-auto p-2 max-lg:max-h-none">
                {lista.slice(0, TOPE).map((f) => (
                  <li key={f.id}>
                    <button type="button" onClick={() => elegir(f)} aria-current={f.id === elegido || undefined}
                      className={cn('flex w-full items-center justify-between gap-3 rounded-lg px-3 py-1.5 text-left transition-colors duration-150', f.id === elegido ? 'lg:bg-marca-50 lg:ring-1 lg:ring-inset lg:ring-marca-200' : 'hover:bg-slate-50', foco)}>
                      <CeldaArticulo nombre={f.articulo.nombrearticulo} familia={familiaDe(f)} src={urlFoto(f.articulo)} detalle={varios ? f.almacen?.nombre : `Código ${codigoVisible(f.articulo)}`} />
                      <span className={cn('shrink-0 text-right font-semibold tabular-nums', f.nivel === 'agotado' ? 'text-red-700' : 'text-slate-900')}>{cantidad(f.stock)}</span>
                    </button>
                  </li>
                ))}
                {lista.length > TOPE && <li className="px-3 py-3 text-sm text-slate-600">Se muestran {TOPE} de {lista.length}. Usa el buscador para llegar a los demás.</li>}
              </ul>
            ) : <Vacio icono={SearchX} titulo="Sin coincidencias" detalle="Prueba con otra palabra." className="py-10" />}
          </Tarjeta>

          <Tarjeta className={cn(!enCelular && 'max-lg:hidden')}>
            {fila ? (
              <>
                <Boton variante="suave" tamano="sm" icono={ArrowLeft} onClick={() => setEnCelular(false)} className="-ml-3 mb-3 lg:hidden">Elegir otro artículo</Boton>
                <div className="mb-5 flex items-center gap-4">
                  <Miniatura src={urlFoto(fila.articulo)} nombre={fila.articulo.nombrearticulo} familia={familiaDe(fila)} className="h-16 w-16 rounded-tarjeta" />
                  <div className="min-w-0">
                    <h2 className="break-words text-xl font-bold leading-snug tracking-tight text-slate-950">{fila.articulo.nombrearticulo}</h2>
                    <p className="text-slate-600">Código {codigoVisible(fila.articulo)} · Almacén {fila.almacen?.nombre}</p>
                  </div>
                </div>
                <Kardex key={fila.id} item={fila} unidad={unidadDe(unidades, fila.articulo.codunidad)?.abreviatura} onVerDocumento={(doc) => setDocumento({ abierto: true, doc })} />
              </>
            ) : (
              <div className="space-y-4"><Esqueleto className="h-16" /><Esqueleto className="h-[74px]" /><Esqueleto className="h-14" /><Esqueleto className="h-14" /></div>
            )}
          </Tarjeta>
        </div>
      )}
      <ViewDocModal isOpen={documento.abierto} documento={documento.doc} familias={familias} onClose={() => setDocumento((d) => ({ ...d, abierto: false }))} />
    </Pagina>
  );
}
