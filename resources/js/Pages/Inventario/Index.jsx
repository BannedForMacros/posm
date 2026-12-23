// Stock: primero lo que falta reponer. Cada artículo abre la historia de sus movimientos.
import React, { useMemo, useState } from 'react';
import { CheckCircle2, CircleSlash, History, Layers, PackageOpen, TriangleAlert } from 'lucide-react';
import { AvisoError, Boton, BotonIcono, Buscador, Esqueleto, Insignia, ListaConTabla, Modal, Pagina, Selector, Vacio } from '@/Components/kit';
import { claseTarjeta, foco } from '@/Components/kit/base';
import { cn } from '@/lib/utils';
import { CeldaArticulo, urlFoto } from '@/Pages/ArticuloManage/components/FotoArticulo';
import TablaLista, { columnaAcciones, useTablaAncha } from '@/Pages/ArticuloManage/components/TablaLista';
import { cantidad, codigoVisible, coincideArticulo, contar, nombresFamilia, unidadDe, useFamiliasCatalogo, useUnidadesMedida } from '@/Pages/ArticuloManage/utils/articulo';
import Kardex from '@/Pages/Warehouse/components/Kardex';
import ViewDocModal from '@/Pages/Warehouse/components/ViewDocModal';
import { useAlmacenes, useStock } from './hooks/useStock';
import { NIVELES } from './utils/stock';

const VISTAS = [
  { clave: 'agotado', nombre: 'Agotados', nota: 'No queda nada', icono: CircleSlash, color: 'bg-red-50 text-red-700' },
  { clave: 'bajo', nombre: 'Por agotarse', nota: 'Llegaron a su mínimo', icono: TriangleAlert, color: 'bg-amber-50 text-amber-800' },
  { clave: 'bien', nombre: 'Disponibles', nota: 'Con stock suficiente', icono: CheckCircle2, color: 'bg-emerald-50 text-emerald-700' },
  { clave: '', nombre: 'Todos', nota: 'Ver la lista completa', icono: Layers, color: 'bg-slate-100 text-slate-700' },
];

/** Resumen que además filtra: tocar "Agotados" deja solo los agotados. */
const Resumen = ({ cuentas, valor, onCambio, cargando }) => (
  <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4" role="group" aria-label="Filtrar por estado del stock">
    {VISTAS.map(({ clave, nombre, nota, icono: Icono, color }) => (
      <button key={nombre} type="button" aria-pressed={valor === clave} onClick={() => onCambio(clave)}
        className={cn(claseTarjeta, 'flex items-center gap-3 px-4 py-3.5 text-left transition-[border-color,box-shadow,background-color] duration-150 hover:border-marca-300 sm:gap-4 sm:px-5',
          valor === clave && 'border-marca-600 ring-1 ring-marca-600', foco)}>
        <span className={cn('grid h-11 w-11 shrink-0 place-items-center rounded-lg max-xl:hidden', color)}><Icono className="h-5 w-5" aria-hidden="true" /></span>
        <span className="min-w-0">
          <span className="block text-sm font-medium text-slate-700">{nombre}</span>
          {cargando ? <Esqueleto className="mt-1 h-8 w-12" /> : <span className={cn('block text-2xl font-bold tabular-nums tracking-tight text-slate-950', clave === 'agotado' && cuentas.agotado > 0 && 'text-red-700')}>{cuentas[clave] ?? cuentas.total}</span>}
          <span className="block text-sm text-slate-600 max-xl:hidden">{nota}</span>
        </span>
      </button>
    ))}
  </div>
);

export default function Index() {
  const { filas, cargando, error, recargar } = useStock();
  const { almacenes } = useAlmacenes();
  const { familias } = useFamiliasCatalogo();
  const { unidades } = useUnidadesMedida();
  const ancha = useTablaAncha();
  const [almacen, setAlmacen] = useState('');
  const [familia, setFamilia] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [nivel, setNivel] = useState('');
  const [historia, setHistoria] = useState({ abierta: false, fila: null });
  const [documento, setDocumento] = useState({ abierto: false, doc: null });
  const varios = almacenes.length > 1;

  const alcance = useMemo(
    // Un artículo eliminado solo interesa si todavía queda algo de él.
    () => filas.filter((f) => (Number(f.articulo.estado ?? 1) === 1 || Number(f.stock) !== 0) && (!almacen || f.almacen_id === Number(almacen)) && (!familia || f.articulo.codfamilia === familia) && coincideArticulo(f.articulo, busqueda)),
    [filas, almacen, familia, busqueda]
  );
  const cuentas = useMemo(() => alcance.reduce((c, f) => ({ ...c, [f.nivel]: c[f.nivel] + 1 }), { agotado: 0, bajo: 0, bien: 0, total: alcance.length }), [alcance]);
  // Lo urgente arriba y, a igual urgencia, por nombre.
  const visibles = useMemo(
    () => alcance.filter((f) => !nivel || f.nivel === nivel)
      .sort((a, b) => NIVELES[a.nivel].orden - NIVELES[b.nivel].orden || a.articulo.nombrearticulo.localeCompare(b.articulo.nombrearticulo, 'es', { sensitivity: 'base' })),
    [alcance, nivel]
  );

  const unidad = (f) => unidadDe(unidades, f.articulo.codunidad)?.abreviatura ?? '';
  const abrir = (fila) => setHistoria({ abierta: true, fila });

  const columnas = [
    {
      name: 'Artículo',
      selector: (f) => f.articulo.nombrearticulo,
      sortable: true,
      grow: 4,
      minWidth: '0px',
      cell: (f) => (
        <CeldaArticulo nombre={f.articulo.nombrearticulo} familia={nombresFamilia(familias, f.articulo).familia} src={urlFoto(f.articulo)} onAbrir={ancha ? undefined : () => abrir(f)} detalle={`Código ${codigoVisible(f.articulo)}${Number(f.articulo.estado ?? 1) === 1 ? '' : ' · artículo inactivo'}`}>
          {varios && !ancha && <p className="text-sm text-slate-600 first-letter:uppercase">{f.almacen?.nombre}</p>}
          {!ancha && f.nivel !== 'bien' && <Insignia tono={NIVELES[f.nivel].tono} className="mt-1.5">{NIVELES[f.nivel].nombre}</Insignia>}
        </CeldaArticulo>
      ),
    },
    { name: 'Familia', selector: (f) => nombresFamilia(familias, f.articulo).familia, sortable: true, grow: 1.5, omit: !ancha, cell: (f) => nombresFamilia(familias, f.articulo).familia || <span className="text-sm text-slate-600">Sin familia</span> },
    { name: 'Almacén', selector: (f) => f.almacen?.nombre ?? '', sortable: true, grow: 1.5, omit: !varios || !ancha, cell: (f) => <span className="first-letter:uppercase">{f.almacen?.nombre}</span> },
    { name: 'Estado', selector: (f) => NIVELES[f.nivel].orden, sortable: true, width: '170px', omit: !ancha, cell: (f) => <Insignia tono={NIVELES[f.nivel].tono}>{NIVELES[f.nivel].nombre}</Insignia> },
    {
      name: 'Stock',
      selector: (f) => Number(f.stock),
      sortable: true,
      right: true,
      width: ancha ? '160px' : '112px',
      cell: (f) => (
        <div className="text-right">
          <p className={cn('whitespace-nowrap text-lg font-bold leading-tight', f.nivel === 'agotado' ? 'text-red-700' : 'text-slate-950')}>{cantidad(f.stock)}<span className="ml-1 text-sm font-medium text-slate-600">{unidad(f)}</span></p>
          {f.minimo > 0 && <p className="whitespace-nowrap text-sm text-slate-600">mínimo {cantidad(f.minimo)}</p>}
        </div>
      ),
    },
    ...(ancha ? [columnaAcciones(1, (f) => <BotonIcono icono={History} etiqueta={`Ver movimientos de ${f.articulo.nombrearticulo}`} onClick={() => abrir(f)} />)] : []),
  ];

  return (
    <Pagina titulo="Stock" descripcion="Lo que tienes hoy en cada almacén. Toca un artículo para ver qué entró y qué salió.">
      <AvisoError onReintentar={recargar}>{error}</AvisoError>
      <Resumen cuentas={cuentas} valor={nivel} onCambio={setNivel} cargando={cargando} />

      <ListaConTabla
        resumen={cargando ? null : contar(visibles.length, 'artículo')}
        filtros={(
          <>
            <Buscador valor={busqueda} onCambio={setBusqueda} placeholder="Nombre, código o código de barras" />
            {varios && (
              <Selector valor={almacen} onCambio={setAlmacen} aria-label="Almacén" className="min-w-0 max-sm:flex-1">
                <option value="">Todos los almacenes</option>
                {almacenes.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
              </Selector>
            )}
            <Selector valor={familia} onCambio={setFamilia} aria-label="Familia" className="min-w-0 max-sm:flex-1">
              <option value="">Todas las familias</option>
              {familias.map((f) => <option key={f.codfamilia} value={f.codfamilia}>{f.familia}</option>)}
            </Selector>
          </>
        )}
      >
        <TablaLista
          columnas={columnas}
          datos={visibles}
          cargando={cargando}
          buscando={Boolean(busqueda.trim() || almacen || familia)}
          onAbrir={abrir}
          vacio={nivel && filas.length ? (
            <Vacio icono={CheckCircle2} titulo={{ agotado: 'Nada agotado', bajo: 'Nada por agotarse', bien: 'Nada con stock suficiente' }[nivel]} detalle={nivel === 'bajo' ? 'Aparecen aquí cuando llegan al mínimo que les pones en Artículos o en Stock inicial.' : 'Los demás artículos están en “Todos”.'} />
          ) : (
            <Vacio icono={PackageOpen} titulo="Aún no hay stock registrado" detalle="Escribe con cuánto empiezas o registra una compra, y el stock se irá calculando solo.">
              <Boton variante="primario" href="/inventario-inicial">Poner stock inicial</Boton>
              <Boton href="/facturacion">Ir a Compras</Boton>
            </Vacio>
          )}
        />
      </ListaConTabla>

      <Modal abierto={historia.abierta} onCerrar={() => setHistoria((h) => ({ ...h, abierta: false }))} ancho="lg" titulo={historia.fila?.articulo.nombrearticulo}
        detalle={historia.fila && <>Código {codigoVisible(historia.fila.articulo)} · Almacén {historia.fila.almacen?.nombre}</>}
        pie={<Boton onClick={() => setHistoria((h) => ({ ...h, abierta: false }))}>Cerrar</Boton>}>
        {historia.fila && <Kardex item={historia.fila} unidad={unidad(historia.fila)} onVerDocumento={(doc) => setDocumento({ abierto: true, doc })} />}
      </Modal>
      <ViewDocModal isOpen={documento.abierto} documento={documento.doc} familias={familias} onClose={() => setDocumento((d) => ({ ...d, abierto: false }))} />
    </Pagina>
  );
}
