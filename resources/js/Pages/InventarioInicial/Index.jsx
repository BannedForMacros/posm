// Stock inicial: con cuánto empieza cada artículo en un almacén, y sus mínimos y máximos ahí.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PackageOpen, PackagePlus, SlidersHorizontal, Warehouse } from 'lucide-react';
import { AvisoError, Boton, Buscador, Interruptor, ListaConTabla, Pagina, Selector, Tarjeta, Vacio, toast } from '@/Components/kit';
import { cn } from '@/lib/utils';
import { BarraEdicion, CampoCifra } from '@/Pages/ArticuloManage/components/EdicionEnLista';
import { CeldaArticulo, urlFoto } from '@/Pages/ArticuloManage/components/FotoArticulo';
import TablaLista, { useTablaAncha } from '@/Pages/ArticuloManage/components/TablaLista';
import { useArticulos } from '@/Pages/ArticuloManage/hooks/useArticulos';
import { cantidad, codigoVisible, coincideArticulo, contar, nombresFamilia, useFamiliasCatalogo } from '@/Pages/ArticuloManage/utils/articulo';
import { useAlmacenes } from '@/Pages/Inventario/hooks/useStock';
import { traer } from '@/Pages/Inventario/utils/stock';

const enviar = async (url, cuerpo) => {
  try {
    const r = await fetch(url, { method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) });
    const data = await r.json().catch(() => ({}));
    return r.ok ? null : String(data.message || `El servidor respondió con el error ${r.status}.`).replace(/^Error:\s*/, '');
  } catch {
    return 'No se pudo conectar con el servidor.';
  }
};

const n = (v) => Number(v) || 0;

export default function InventarioIndex() {
  const { almacenes, cargando: cargandoAlmacenes, error: errorAlmacenes, recargar: recargarAlmacenes } = useAlmacenes();
  const { articulos, loading: cargandoArticulos } = useArticulos();
  const { familias } = useFamiliasCatalogo();
  const ancha = useTablaAncha();
  const [almacenId, setAlmacenId] = useState('');
  const [todas, setTodas] = useState([]);
  const [cargandoFilas, setCargando] = useState(true);
  const cargando = cargandoFilas || cargandoArticulos;
  const [error, setError] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [solo, setSolo] = useState('');
  const [modo, setModo] = useState(null); // null = ver, 'stock' o 'limites'
  const [borrador, setBorrador] = useState({}); // { codarticulo: { stock, min, max } }
  const [guardando, setGuardando] = useState(false);
  const turno = useRef(0);

  // Con un almacén ya elegido se ve algo útil al entrar.
  useEffect(() => { if (!almacenId && almacenes.length) setAlmacenId(String(almacenes[0].id)); }, [almacenes, almacenId]);

  const cargar = useCallback(async () => {
    if (!almacenId) return;
    const mio = ++turno.current;
    setCargando(true);
    setError('');
    try {
      const data = await traer(`/api/inventario-inicial?almacen_id=${almacenId}`, 'No se pudo cargar el stock inicial.');
      if (mio === turno.current) setTodas(data);
    } catch (e) {
      if (mio === turno.current) { setTodas([]); setError(e.message); }
    } finally {
      if (mio === turno.current) setCargando(false);
    }
  }, [almacenId]);
  useEffect(() => { cargar(); }, [cargar]);

  const porCodigo = useMemo(() => new Map(articulos.map((a) => [a.codarticulo, a])), [articulos]);
  // El servidor también envía los artículos eliminados: aquí solo se trabaja con los activos.
  const filas = useMemo(() => (articulos.length ? todas.filter((f) => porCodigo.has(f.codarticulo)) : todas), [todas, articulos, porCodigo]);
  const completas = useMemo(() => filas.map((f) => ({ ...f, art: porCodigo.get(f.codarticulo) ?? { codarticulo: f.codarticulo, nombrearticulo: f.nombrearticulo } })), [filas, porCodigo]);
  const conStock = filas.filter((f) => n(f.stock_inicial) > 0).length;
  const visibles = useMemo(
    () => completas.filter((f) => coincideArticulo(f.art, busqueda) && (!solo || (solo === 'con') === (n(f.stock_inicial) > 0))),
    [completas, busqueda, solo]
  );

  const empezar = (m) => { setBorrador({}); setModo(m); };
  const terminar = () => { setModo(null); setBorrador({}); };
  const escribir = (cod, campo, valor) => setBorrador((b) => ({ ...b, [cod]: { ...b[cod], [campo]: valor } }));
  const texto = (f, campo, guardado) => borrador[f.codarticulo]?.[campo] ?? (n(guardado) ? String(n(guardado)) : '');

  const pendientes = useMemo(() => {
    if (modo === 'stock') return filas.filter((f) => !(n(f.stock_inicial) > 0) && n(borrador[f.codarticulo]?.stock) > 0);
    if (modo === 'limites') return filas.filter((f) => {
      const b = borrador[f.codarticulo];
      return b && ((b.min !== undefined && n(b.min) !== n(f.stock_minimo)) || (b.max !== undefined && n(b.max) !== n(f.stock_maximo)));
    });
    return [];
  }, [modo, filas, borrador]);
  const limites = (f) => ({ min: n(borrador[f.codarticulo]?.min ?? f.stock_minimo), max: n(borrador[f.codarticulo]?.max ?? f.stock_maximo) });

  const guardar = async () => {
    setGuardando(true);
    const fallos = [];
    for (const f of pendientes) {
      const base = { almacen_id: Number(almacenId), cod_articulo: f.codarticulo };
      const { min, max } = limites(f);
      const fallo = modo === 'stock'
        ? await enviar('/api/inventario-inicial/registrar-stock', { ...base, stock_inicial: n(borrador[f.codarticulo].stock) })
        : await enviar('/api/inventario-inicial/registrar-minmax', { ...base, stock_minimo: min, stock_maximo: max });
      if (fallo) fallos.push({ cod: f.codarticulo, texto: `${f.nombrearticulo}: ${fallo}` });
    }
    await cargar();
    setGuardando(false);
    const bien = pendientes.length - fallos.length;
    if (fallos.length) {
      // Lo que falló se queda escrito para reintentar.
      setBorrador((b) => Object.fromEntries(fallos.map(({ cod }) => [cod, b[cod]])));
      toast(`${bien ? `Se guardaron ${bien}, pero ${fallos.length} no:` : 'No se pudo guardar:'}\n${fallos.slice(0, 3).map((x) => x.texto).join('\n')}${fallos.length > 3 ? `\ny ${fallos.length - 3} más` : ''}`, 'error');
      return;
    }
    toast(modo === 'stock' ? `Stock inicial guardado en ${contar(bien, 'artículo')}` : `Mínimos y máximos guardados en ${contar(bien, 'artículo')}`);
    terminar();
  };

  const cambiarEstado = async (f) => {
    const fallo = await enviar('/api/inventario-inicial/update-estado', { codarticulo: f.codarticulo, almacen_id: Number(almacenId), activo: f.activo ? 0 : 1 });
    if (fallo) return toast(fallo, 'error');
    setTodas((l) => l.map((x) => (x.codarticulo === f.codarticulo ? { ...x, activo: f.activo ? 0 : 1 } : x)));
    toast(f.activo ? 'Registro desactivado' : 'Registro activado');
  };

  const vacioONumero = (v) => (n(v) ? <span className="font-semibold text-slate-950">{cantidad(v)}</span> : <span className="text-sm text-slate-600">Sin definir</span>);
  const campoLimite = (f, campo, guardado, nombre) => (
    <CampoCifra serie={campo} etiqueta={`Stock ${nombre} de ${f.nombrearticulo}`} valor={texto(f, campo, guardado)} onCambio={(v) => escribir(f.codarticulo, campo, v)}
      error={campo === 'max' && limites(f).max > 0 && limites(f).max < limites(f).min} className={ancha ? 'w-28' : 'w-[72px]'} />
  );
  const invalidos = modo === 'limites' && pendientes.some((f) => limites(f).max > 0 && limites(f).max < limites(f).min);

  const columnas = [
    {
      name: 'Artículo',
      selector: (f) => f.nombrearticulo,
      sortable: !modo,
      grow: 4,
      minWidth: '0px',
      cell: (f) => (
        <CeldaArticulo nombre={f.nombrearticulo} familia={nombresFamilia(familias, f.art).familia} src={urlFoto(f.art)} detalle={`Código ${codigoVisible(f.art)}`}
          className={cn(!ancha && modo === 'limites' && '[&>span:first-child]:hidden')}>
          {!ancha && !modo && Boolean(f.inventario_id) && <Interruptor activo={Boolean(f.activo)} onCambio={() => cambiarEstado(f)} etiqueta={f.activo ? 'Activo' : 'Inactivo'} className="mt-2 items-center gap-2 text-sm [&>button]:mt-0" />}
          {!ancha && !modo && (n(f.stock_minimo) > 0 || n(f.stock_maximo) > 0) && <p className="text-sm text-slate-600">Mínimo {cantidad(n(f.stock_minimo))} · máximo {n(f.stock_maximo) ? cantidad(f.stock_maximo) : 'libre'}</p>}
        </CeldaArticulo>
      ),
    },
    {
      name: ancha ? 'Stock inicial' : 'Inicial',
      selector: (f) => n(f.stock_inicial),
      sortable: !modo,
      right: true,
      width: ancha ? '180px' : '132px',
      omit: !ancha && modo === 'limites',
      cell: (f) => (modo === 'stock' && !(n(f.stock_inicial) > 0)
        ? <CampoCifra serie="stock" etiqueta={`Stock inicial de ${f.nombrearticulo}`} valor={texto(f, 'stock', 0)} onCambio={(v) => escribir(f.codarticulo, 'stock', v)} className={ancha ? 'w-28' : 'w-24'} />
        : n(f.stock_inicial) ? <span className="text-lg font-bold text-slate-950">{cantidad(f.stock_inicial)}</span> : <span className="text-sm text-slate-600">Sin registrar</span>),
    },
    { name: 'Mínimo', selector: (f) => n(f.stock_minimo), sortable: !modo, right: true, width: ancha ? '160px' : '90px', style: ancha ? undefined : { paddingLeft: '4px', paddingRight: '4px' }, omit: !ancha && modo !== 'limites', cell: (f) => (modo === 'limites' ? campoLimite(f, 'min', f.stock_minimo, 'mínimo') : vacioONumero(f.stock_minimo)) },
    { name: 'Máximo', selector: (f) => n(f.stock_maximo), sortable: !modo, right: true, width: ancha ? '160px' : '100px', omit: !ancha && modo !== 'limites', cell: (f) => (modo === 'limites' ? campoLimite(f, 'max', f.stock_maximo, 'máximo') : vacioONumero(f.stock_maximo)) },
    {
      name: 'Activo',
      width: '110px',
      omit: Boolean(modo) || !ancha,
      style: { justifyContent: 'flex-end' },
      cell: (f) => (f.inventario_id
        ? <Interruptor activo={Boolean(f.activo)} onCambio={() => cambiarEstado(f)} etiqueta={`Registro activo de ${f.nombrearticulo}`} className="[&>span]:sr-only" />
        : null),
    },
  ];

  const sinAlmacen = !cargandoAlmacenes && !errorAlmacenes && !almacenes.length;

  return (
    <Pagina titulo="Stock inicial" descripcion="Con cuánto empieza cada artículo. Se anota una sola vez."
      acciones={!modo && !sinAlmacen && (
        <>
          <Boton icono={SlidersHorizontal} onClick={() => empezar('limites')} disabled={cargando || !filas.length} className="max-sm:w-full">Poner mínimos y máximos</Boton>
          <Boton variante="primario" icono={PackagePlus} onClick={() => empezar('stock')} disabled={cargando || !filas.length || conStock === filas.length} className="max-sm:w-full">Anotar stock inicial</Boton>
        </>
      )}>
      <AvisoError onReintentar={recargarAlmacenes}>{errorAlmacenes}</AvisoError>
      <AvisoError onReintentar={cargar}>{error}</AvisoError>

      {sinAlmacen ? (
        <Tarjeta>
          <Vacio icono={Warehouse} titulo="Primero crea un almacén" detalle="El stock se guarda por almacén; basta con uno para empezar.">
            <Boton variante="primario" href="/almacenes">Ir a Almacenes</Boton>
          </Vacio>
        </Tarjeta>
      ) : (
        <ListaConTabla
          resumen={cargando ? null : `${conStock} de ${contar(filas.length, 'artículo')} con stock inicial`}
          filtros={(
            <>
              {almacenes.length > 1 && (
                <Selector valor={almacenId} onCambio={setAlmacenId} disabled={Boolean(modo)} aria-label="Almacén" className="min-w-0 max-sm:w-full">
                  {almacenes.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
                </Selector>
              )}
              <Buscador valor={busqueda} onCambio={setBusqueda} placeholder="Nombre, código o código de barras" />
              <Selector valor={solo} onCambio={setSolo} aria-label="Stock inicial" className="max-sm:w-full" opciones={[{ valor: '', nombre: 'Ver todos' }, { valor: 'sin', nombre: 'Sin stock inicial' }, { valor: 'con', nombre: 'Con stock inicial' }]} />
            </>
          )}
        >
          <TablaLista
            columnas={columnas}
            datos={visibles}
            keyField="codarticulo"
            cargando={cargando}
            buscando={Boolean(busqueda.trim() || solo)}
            porPagina={50}
            vacio={(
              <Vacio icono={PackageOpen} titulo="Aún no hay artículos" detalle="Crea tus artículos y vuelve para decir cuántos tienes.">
                <Boton variante="primario" href="/articulos-manage">Ir a Artículos</Boton>
              </Vacio>
            )}
          />
        </ListaConTabla>
      )}

      <BarraEdicion
        visible={Boolean(modo)}
        texto={invalidos ? 'Hay un máximo menor que su mínimo' : pendientes.length ? `${contar(pendientes.length, 'artículo')} por guardar` : modo === 'stock' ? 'Escribe cuántos tienes de cada artículo' : 'Escribe el mínimo y el máximo de cada artículo'}
        ayuda={modo === 'stock' ? 'Enter pasa al siguiente. Una vez guardado ya no se cambia aquí: revisa antes de guardar.' : 'Enter pasa al siguiente. Al llegar al mínimo, Stock avisa que está por agotarse.'}
        textoGuardar={modo === 'stock' ? 'Guardar stock inicial' : 'Guardar límites'}
        puedeGuardar={pendientes.length > 0 && !invalidos}
        guardando={guardando}
        onGuardar={guardar}
        onCancelar={terminar}
      />
    </Pagina>
  );
}
