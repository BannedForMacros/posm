// Artículos de la empresa activa.
import React, { useMemo, useState } from 'react';
import { Eye, PackagePlus, Pencil, Plus, Trash2 } from 'lucide-react';
import { AvisoError, Boton, BotonIcono, Buscador, ListaConTabla, Pagina, Selector, Vacio, toast } from '@/Components/kit';
import { useArticulos } from './hooks/useArticulos';
import ArticuloModal from './components/ArticuloModal';
import { CeldaArticulo, urlFoto } from './components/FotoArticulo';
import TablaLista, { columnaAcciones, useTablaAncha } from './components/TablaLista';
import { ViewModal } from './components/ViewModal';
import { cantidad, codigoVisible, coincideArticulo, compararCodigos, contar, nombresFamilia, unidadDe, useFamiliasCatalogo, useUnidadesMedida } from './utils/articulo';

// Lo que suele faltar completar en el catálogo.
const FALTA = {
  foto: (a) => !urlFoto(a),
  barras: (a) => !a.codbarra,
  familia: (a) => !a.codfamilia,
};

const ArticulosManage = () => {
  const { articulos, loading, error, fetchArticulos, eliminarArticulo } = useArticulos();
  const { familias, cargando: cargandoFamilias, recargar: recargarFamilias } = useFamiliasCatalogo();
  const { unidades } = useUnidadesMedida();
  const ancha = useTablaAncha();
  const [busqueda, setBusqueda] = useState('');
  const [familia, setFamilia] = useState('');
  const [falta, setFalta] = useState('');
  const [formulario, setFormulario] = useState({ abierto: false, articulo: null });
  const [detalle, setDetalle] = useState({ abierto: false, articulo: null });

  const filtrados = useMemo(
    () => articulos.filter((a) => coincideArticulo(a, busqueda) && (!familia || a.codfamilia === familia) && (!falta || FALTA[falta](a))),
    [articulos, busqueda, familia, falta]
  );
  const filtrando = Boolean(busqueda.trim() || familia || falta);

  const abrirFormulario = (articulo = null) => {
    recargarFamilias(); // por si se crearon familias en otra pestaña
    setDetalle((d) => ({ ...d, abierto: false }));
    setFormulario({ abierto: true, articulo });
  };
  const verDetalle = (articulo) => setDetalle({ abierto: true, articulo });

  const alGuardar = async (_, mensaje) => {
    setFormulario((f) => ({ ...f, abierto: false }));
    await fetchArticulos();
    toast(mensaje || 'Artículo guardado');
  };

  const columnas = [
    {
      name: 'Artículo',
      selector: (a) => a.nombrearticulo,
      sortable: true,
      grow: 4,
      minWidth: '0px',
      cell: (a) => {
        const nombres = nombresFamilia(familias, a);
        return (
          <CeldaArticulo nombre={a.nombrearticulo} familia={nombres.familia} src={urlFoto(a)}
            detalle={<>Código {codigoVisible(a)}{!ancha && nombres.familia && ` · ${nombres.familia}`}{a.codbarra && <span className="max-sm:block"><span className="max-sm:hidden"> · </span>Barras {a.codbarra}</span>}</>} />
        );
      },
    },
    { name: 'Código', selector: (a) => codigoVisible(a), sortable: true, sortFunction: (a, b) => compararCodigos(codigoVisible(a), codigoVisible(b)), omit: true },
    {
      name: 'Familia',
      selector: (a) => { const n = nombresFamilia(familias, a); return `${n.familia} ${n.subfamilia}`; },
      sortable: true,
      grow: 2,
      omit: !ancha,
      cell: (a) => {
        const n = nombresFamilia(familias, a);
        return n.familia ? (
          <div className="min-w-0">
            <p className="truncate font-medium text-slate-900">{n.familia}</p>
            {n.subfamilia && <p className="truncate text-sm text-slate-600">{n.subfamilia}</p>}
          </div>
        ) : <span className="text-sm text-slate-600">Sin familia</span>;
      },
    },
    {
      name: 'Unidad',
      selector: (a) => unidadDe(unidades, a.codunidad)?.unidad ?? '',
      sortable: true,
      width: '150px',
      omit: !ancha,
      cell: (a) => <span className="capitalize">{unidadDe(unidades, a.codunidad)?.unidad}</span>,
    },
    {
      name: 'Stock mínimo',
      selector: (a) => Number(a.stockminimo ?? 0),
      sortable: true,
      right: true,
      width: '160px',
      omit: !ancha,
      cell: (a) => (Number(a.stockminimo) || Number(a.stockmaximo) ? (
        <div className="text-right">
          <p className="font-medium text-slate-900">{cantidad(a.stockminimo)}</p>
          {Number(a.stockmaximo) > 0 && <p className="text-sm text-slate-600">máximo {cantidad(a.stockmaximo)}</p>}
        </div>
      ) : <span className="text-sm text-slate-600">Sin definir</span>),
    },
    columnaAcciones(ancha ? 3 : 1, (a) => (
      <>
        <BotonIcono icono={Eye} etiqueta="Ver ficha" onClick={() => verDetalle(a)} />
        {ancha && <BotonIcono icono={Pencil} etiqueta="Editar" onClick={() => abrirFormulario(a)} />}
        {ancha && <BotonIcono icono={Trash2} etiqueta="Eliminar" tono="peligro" onClick={() => eliminarArticulo(a)} />}
      </>
    )),
  ];

  return (
    <Pagina titulo="Artículos" descripcion="Todo lo que vendes o guardas en el almacén."
      acciones={<Boton variante="primario" icono={Plus} onClick={() => abrirFormulario()} className="max-sm:w-full">Nuevo artículo</Boton>}>
      <AvisoError onReintentar={fetchArticulos}>{error}</AvisoError>

      <ListaConTabla
        resumen={loading ? null : filtrando ? `${filtrados.length} de ${contar(articulos.length, 'artículo')}` : contar(articulos.length, 'artículo')}
        filtros={(
          <>
            <Buscador valor={busqueda} onCambio={setBusqueda} placeholder="Nombre, código o código de barras" />
            <Selector valor={familia} onCambio={setFamilia} aria-label="Familia" className="min-w-0 max-sm:flex-[3]">
              <option value="">Todas las familias</option>
              {familias.map((f) => <option key={f.codfamilia} value={f.codfamilia}>{f.familia}</option>)}
            </Selector>
            <Selector valor={falta} onCambio={setFalta} aria-label="Datos por completar" className="min-w-0 max-sm:flex-[2]" opciones={[
              { valor: '', nombre: 'Ver todos' },
              { valor: 'foto', nombre: 'Sin foto' },
              { valor: 'barras', nombre: 'Sin código de barras' },
              { valor: 'familia', nombre: 'Sin familia' },
            ]} />
          </>
        )}
      >
        <TablaLista
          columnas={columnas}
          datos={filtrados}
          keyField="codarticulo"
          cargando={loading}
          buscando={filtrando}
          onAbrir={verDetalle}
          vacio={(
            <Vacio icono={PackagePlus} titulo="Aún no tienes artículos" detalle="Crea el primero con su nombre; el código se asigna solo y el precio lo pones en Listas de precios.">
              <Boton variante="primario" icono={Plus} onClick={() => abrirFormulario()}>Crear el primer artículo</Boton>
            </Vacio>
          )}
        />
      </ListaConTabla>

      <ArticuloModal
        isOpen={formulario.abierto}
        articulo={formulario.articulo}
        familias={familias}
        cargandoFamilias={cargandoFamilias}
        onClose={() => setFormulario((f) => ({ ...f, abierto: false }))}
        onGuardado={alGuardar}
      />
      <ViewModal
        isOpen={detalle.abierto}
        articulo={detalle.articulo}
        familias={familias}
        unidades={unidades}
        onClose={() => setDetalle((d) => ({ ...d, abierto: false }))}
        onEditar={() => abrirFormulario(detalle.articulo)}
        onEliminar={async () => { if (await eliminarArticulo(detalle.articulo)) setDetalle((d) => ({ ...d, abierto: false })); }}
      />
    </Pagina>
  );
};

export default ArticulosManage;
