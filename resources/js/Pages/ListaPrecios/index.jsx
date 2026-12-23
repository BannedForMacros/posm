// Listas de precios: se elige la lista y se ven (o cambian) sus precios en la misma pantalla.
import React, { useEffect, useMemo, useState } from 'react';
import { usePage } from '@inertiajs/react';
import { Archive, ClipboardList, PackageOpen, Pencil, Plus } from 'lucide-react';
import { AvisoError, Boton, Buscador, Insignia, Pagina, Pestanas, Selector, Tarjeta, Vacio, Esqueleto, toast } from '@/Components/kit';
import { BarraEdicion, CampoCifra } from '@/Pages/ArticuloManage/components/EdicionEnLista';
import { CeldaArticulo, urlFoto } from '@/Pages/ArticuloManage/components/FotoArticulo';
import TablaLista, { useTablaAncha } from '@/Pages/ArticuloManage/components/TablaLista';
import { useArticulos } from '@/Pages/ArticuloManage/hooks/useArticulos';
import { codigoVisible, coincideArticulo, contar, nombresFamilia, useFamiliasCatalogo } from '@/Pages/ArticuloManage/utils/articulo';
import CreateModal from './components/CreateModal';
import { guardarPrecios, useDetalleLista, useListaPrecios } from './hooks/useListaPrecios';

const soles = (v) => Number(v).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fecha = (v) => (v ? String(v).slice(0, 10).split('-').reverse().join('/') : '');
const clave = (d) => `${d.codarticulo}-${d.codunidad}`;

const ListaPreciosIndex = () => {
  const { auth, empresaActual } = usePage().props;
  // El servidor solo deja cambiar precios a quien administra: a los demás no se les ofrece.
  const administra = Boolean(auth?.user?.is_superadmin) || ['admin', 'superadmin'].includes(empresaActual?.rol);
  const { listas, loading, error, desactivarLista, loadListas } = useListaPrecios();
  const { articulos, loading: cargandoArticulos } = useArticulos();
  const { familias } = useFamiliasCatalogo();
  const ancha = useTablaAncha();
  const [elegida, setElegida] = useState(null);
  const [creando, setCreando] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [familia, setFamilia] = useState('');
  const [soloSinPrecio, setSoloSinPrecio] = useState('');
  const [cambios, setCambios] = useState(null); // null = solo ver; { clave: 'texto' } = editando
  const [guardando, setGuardando] = useState(false);

  // Primero las activas: son las que se usan al vender.
  const ordenadas = useMemo(() => [...listas].sort((a, b) => Number(b.estado) - Number(a.estado)), [listas]);
  const lista = ordenadas.find((l) => l.id === elegida) ?? ordenadas[0];
  const { detalle, cargando, error: errorDetalle, recargar } = useDetalleLista(lista?.id);
  useEffect(() => { setCambios(null); }, [lista?.id]);

  const porCodigo = useMemo(() => new Map(articulos.map((a) => [a.codarticulo, a])), [articulos]);
  const filas = useMemo(() => detalle.map((d) => {
    const art = porCodigo.get(d.codarticulo) ?? { codarticulo: d.codarticulo, nombrearticulo: d.nombre_articulo, codbarra: d.codbarra };
    return { ...d, art, ...nombresFamilia(familias, art) };
  }), [detalle, porCodigo, familias]);
  const sinPrecio = filas.filter((f) => !(Number(f.precio_publico) > 0)).length;
  const visibles = useMemo(
    () => filas.filter((f) => coincideArticulo(f.art, busqueda) && (!familia || f.art.codfamilia === familia) && (!soloSinPrecio || !(Number(f.precio_publico) > 0))),
    [filas, busqueda, familia, soloSinPrecio]
  );

  const editando = cambios !== null;
  const modificadas = editando ? filas.filter((f) => cambios[clave(f)] !== undefined && Number(cambios[clave(f)] || 0) !== Number(f.precio_publico)) : [];

  const guardar = async () => {
    setGuardando(true);
    try {
      await guardarPrecios(lista.id, modificadas.map((f) => ({ cod_articulo: f.codarticulo, cod_unidad: f.codunidad, precio: Number(cambios[clave(f)] || 0) })));
      toast(modificadas.length === 1 ? 'Precio actualizado' : `${modificadas.length} precios actualizados`);
      await recargar();
      setCambios(null);
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setGuardando(false);
    }
  };

  const columnas = [
    {
      name: 'Artículo',
      selector: (f) => f.nombre_articulo,
      sortable: true,
      grow: 4,
      minWidth: '0px',
      cell: (f) => <CeldaArticulo nombre={f.nombre_articulo} familia={f.familia} src={urlFoto(f.art)} detalle={`Código ${codigoVisible(f.art)}`} />,
    },
    {
      name: 'Familia',
      selector: (f) => `${f.familia} ${f.subfamilia}`,
      sortable: true,
      grow: 2,
      hide: 'md',
      cell: (f) => (f.familia ? (
        <div className="min-w-0"><p className="truncate font-medium text-slate-900">{f.familia}</p>{f.subfamilia && <p className="truncate text-sm text-slate-600">{f.subfamilia}</p>}</div>
      ) : <span className="text-sm text-slate-600">Sin familia</span>),
    },
    { name: 'Se vende por', selector: (f) => f.nombre_unidad ?? '', sortable: true, width: '160px', hide: 'md', cell: (f) => <span className="first-letter:uppercase">{f.nombre_unidad}</span> },
    {
      name: 'Precio',
      selector: (f) => Number(f.precio_publico),
      sortable: !editando, // al ordenar mientras se escribe, las filas cambiarían de sitio
      right: true,
      width: ancha ? '176px' : editando ? '148px' : '136px',
      cell: (f) => {
        if (editando) {
          const valor = cambios[clave(f)] ?? (Number(f.precio_publico) ? Number(f.precio_publico).toFixed(2) : '');
          return <CampoCifra serie="precio" decimales={2} prefijo="S/" placeholder="0.00" etiqueta={`Precio de ${f.nombre_articulo}`} valor={valor} onCambio={(v) => setCambios((c) => ({ ...c, [clave(f)]: v }))} className={ancha ? 'w-32' : 'w-28'} />;
        }
        return Number(f.precio_publico) > 0
          ? <span className="whitespace-nowrap font-precio text-[22px] font-bold leading-none text-slate-950"><span className="mr-1 text-base font-semibold text-slate-600">S/</span>{soles(f.precio_publico)}</span>
          : <Insignia tono="alerta">Sin precio</Insignia>;
      },
    },
  ];

  const nueva = administra && <Boton variante="primario" icono={Plus} onClick={() => setCreando(true)} disabled={editando} className="max-sm:w-full">Nueva lista</Boton>;

  return (
    <Pagina titulo="Listas de precios" descripcion="A cuánto vendes cada artículo. Puedes tener una para el público y otra para mayoristas." acciones={nueva}>
      <AvisoError onReintentar={loadListas}>{error}</AvisoError>

      {loading ? (
        <Tarjeta><div className="space-y-3" role="status" aria-label="Cargando">{Array.from({ length: 6 }).map((_, i) => <Esqueleto key={i} className="h-10" />)}</div></Tarjeta>
      ) : !lista ? !error && (
        <Tarjeta>
          <Vacio icono={ClipboardList} titulo="Aún no tienes listas de precios" detalle="Crea la primera, ponle precio a tus artículos y ya podrás venderlos.">
            {administra && <Boton variante="primario" icono={Plus} onClick={() => setCreando(true)}>Crear la primera lista</Boton>}
          </Vacio>
        </Tarjeta>
      ) : (
        <>
          {ordenadas.length > 1 && (
            <Pestanas valor={lista.id} onCambio={(id) => !editando && setElegida(id)} etiqueta="Lista de precios"
              opciones={ordenadas.map((l) => ({ valor: l.id, nombre: Number(l.estado) === 1 ? l.nombre : `${l.nombre} (inactiva)` }))} />
          )}
          <Tarjeta
            sinRelleno
            className="overflow-hidden"
            titulo={<span className="flex flex-wrap items-center gap-2.5"><span className="break-words first-letter:uppercase">{lista.nombre}</span><Insignia tono={Number(lista.estado) === 1 ? 'bien' : 'neutro'}>{Number(lista.estado) === 1 ? 'Activa' : 'Inactiva'}</Insignia></span>}
            detalle={cargando ? 'Cargando precios…' : `${contar(filas.length, 'artículo')}${sinPrecio ? `, ${sinPrecio} sin precio` : ''} · creada el ${fecha(lista.created_at)}`}
            acciones={administra && !editando && (
              <>
                {Number(lista.estado) === 1 && <Boton variante="suave" icono={Archive} onClick={() => desactivarLista(lista)}>Desactivar</Boton>}
                <Boton icono={Pencil} onClick={() => setCambios({})} disabled={cargando || !filas.length}>Cambiar precios</Boton>
              </>
            )}
          >
            {errorDetalle && <AvisoError onReintentar={recargar} className="mx-5 mb-4">{errorDetalle}</AvisoError>}
            <div className="flex flex-wrap items-center gap-2 px-5 pb-4">
              <Buscador valor={busqueda} onCambio={setBusqueda} placeholder="Nombre, código o código de barras" />
              <Selector valor={familia} onCambio={setFamilia} aria-label="Familia" className="min-w-0 max-sm:flex-[3]">
                <option value="">Todas las familias</option>
                {familias.map((f) => <option key={f.codfamilia} value={f.codfamilia}>{f.familia}</option>)}
              </Selector>
              <Selector valor={soloSinPrecio} onCambio={setSoloSinPrecio} aria-label="Precio" className="min-w-0 max-sm:flex-[2]" opciones={[{ valor: '', nombre: 'Ver todos' }, { valor: '1', nombre: `Sin precio: ${sinPrecio}` }]} />
            </div>
            <TablaLista
              columnas={columnas}
              datos={visibles}
              keyField="codarticulo"
              cargando={cargando}
              buscando={Boolean(busqueda.trim() || familia || soloSinPrecio)}
              porPagina={50}
              vacio={<Vacio icono={PackageOpen} titulo="Esta lista no tiene artículos" detalle="Las listas toman los artículos que existían al crearlas." />}
            />
          </Tarjeta>
          <BarraEdicion
            visible={editando}
            texto={modificadas.length ? `${contar(modificadas.length, 'precio')} por guardar` : 'Escribe los precios nuevos'}
            ayuda="Enter pasa al artículo siguiente."
            textoGuardar="Guardar precios"
            puedeGuardar={modificadas.length > 0}
            guardando={guardando}
            onGuardar={guardar}
            onCancelar={() => setCambios(null)}
          />
        </>
      )}

      <CreateModal
        isOpen={creando}
        onClose={() => setCreando(false)}
        listas={ordenadas}
        articulos={articulos}
        cargando={cargandoArticulos}
        familias={familias}
        onCreated={async (id) => { await loadListas(); setElegida(id); setCreando(false); }}
      />
    </Pagina>
  );
};

export default ListaPreciosIndex;
