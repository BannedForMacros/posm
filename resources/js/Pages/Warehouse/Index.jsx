// Documentos de almacén: el papel que respalda cada ingreso y cada salida.
import React, { useMemo, useState } from 'react';
import { Eye, FileText } from 'lucide-react';
import { AvisoError, Boton, BotonIcono, Buscador, ListaConTabla, Pagina, Pestanas, Selector, Vacio } from '@/Components/kit';
import TablaLista, { columnaAcciones } from '@/Pages/ArticuloManage/components/TablaLista';
import { contar, useFamiliasCatalogo } from '@/Pages/ArticuloManage/utils/articulo';
import { useAlmacenes } from '@/Pages/Inventario/hooks/useStock';
import { diasDesde, fecha, hora, signo } from '@/Pages/Inventario/utils/stock';
import { IconoMovimiento, origenDe, tipoDe } from './components/TipoMovimiento';
import ViewDocModal from './components/ViewDocModal';
import { useWarehouseDocuments } from './hooks/useWarehouseDocuments';

const WarehouseIndex = () => {
  const { documents, loading, error, recargar } = useWarehouseDocuments();
  const { almacenes } = useAlmacenes();
  const { familias } = useFamiliasCatalogo(); // para el dibujo de los artículos sin foto
  const [busqueda, setBusqueda] = useState('');
  const [tipo, setTipo] = useState('todos');
  const [dias, setDias] = useState('');
  const [ver, setVer] = useState({ abierto: false, documento: null });
  const varios = almacenes.length > 1;
  const nombreAlmacen = (d) => almacenes.find((a) => a.id === d.almacen_id)?.nombre ?? '';

  const alcance = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return documents.filter((d) => (dias === '' || diasDesde(d.fecha) <= Number(dias))
      && (!q || [d.id, fecha(d.fecha), tipoDe(d.tipo_movimiento).nombre, d.operacion?.descripcion, d.user?.name, origenDe(d)].some((v) => String(v ?? '').toLowerCase().includes(q))));
  }, [documents, busqueda, dias]);
  const visibles = tipo === 'todos' ? alcance : alcance.filter((d) => signo(d.tipo_movimiento) === Number(tipo));
  const cuenta = (s) => alcance.filter((d) => signo(d.tipo_movimiento) === s).length;
  const otros = cuenta(0);
  const abrir = (documento) => setVer({ abierto: true, documento });

  const columnas = [
    {
      name: 'Movimiento',
      selector: (d) => d.tipo_movimiento,
      sortable: true,
      grow: 3,
      minWidth: '0px',
      cell: (d) => (
        <div className="flex min-w-0 items-center gap-3 py-0.5">
          <IconoMovimiento tipo={d.tipo_movimiento} />
          <div className="min-w-0">
            <p className="font-semibold leading-snug text-slate-950">{tipoDe(d.tipo_movimiento).nombre}{d.operacion?.descripcion && ` por ${d.operacion.descripcion.toLowerCase()}`}</p>
            <p className="text-sm text-slate-600">Documento n.º {d.id}{origenDe(d) && ` · ${origenDe(d)}`}</p>
            <p className="text-sm text-slate-600 min-[960px]:hidden">{fecha(d.fecha)}, {hora(d.fecha)}</p>
          </div>
        </div>
      ),
    },
    {
      name: 'Fecha',
      selector: (d) => d.fecha,
      sortable: true,
      grow: 1.5,
      hide: 'md',
      cell: (d) => <div><p className="font-medium text-slate-900">{fecha(d.fecha)}</p><p className="text-sm text-slate-600">{hora(d.fecha)}</p></div>,
    },
    { name: 'Almacén', selector: nombreAlmacen, sortable: true, grow: 1.5, hide: 'md', omit: !varios, cell: (d) => <span className="first-letter:uppercase">{nombreAlmacen(d)}</span> },
    { name: 'Registrado por', selector: (d) => d.user?.name ?? '', sortable: true, grow: 1.5, hide: 'md', cell: (d) => d.user?.name ?? <span className="text-sm text-slate-600">Sin usuario</span> },
    columnaAcciones(1, (d) => <BotonIcono icono={Eye} etiqueta={`Ver documento ${d.id}`} onClick={() => abrir(d)} />),
  ];

  return (
    <Pagina titulo="Documentos de almacén" descripcion="Cada compra, venta o devolución deja aquí su constancia de lo que entró o salió.">
      <AvisoError onReintentar={recargar}>{error}</AvisoError>

      <ListaConTabla
        resumen={loading ? null : contar(visibles.length, 'documento')}
        filtros={(
          <>
            <Pestanas valor={tipo} onCambio={setTipo} etiqueta="Tipo de movimiento" opciones={[
              { valor: 'todos', nombre: 'Todos', cuenta: alcance.length },
              { valor: '1', nombre: 'Ingresos', cuenta: cuenta(1) },
              { valor: '-1', nombre: 'Salidas', cuenta: cuenta(-1) },
              ...(otros ? [{ valor: '0', nombre: 'Transferencias', cuenta: otros }] : []),
            ]} />
            <Buscador valor={busqueda} onCambio={setBusqueda} placeholder="Número, motivo o persona" className="sm:w-72" />
            <Selector valor={dias} onCambio={setDias} aria-label="Fecha" className="max-sm:w-full" opciones={[
              { valor: '', nombre: 'Cualquier fecha' },
              { valor: '0', nombre: 'Hoy' },
              { valor: '6', nombre: 'Últimos 7 días' },
              { valor: '29', nombre: 'Últimos 30 días' },
            ]} />
          </>
        )}
      >
        <TablaLista
          columnas={columnas}
          datos={visibles}
          cargando={loading}
          buscando={Boolean(busqueda.trim() || dias !== '' || (tipo !== 'todos' && documents.length))}
          onAbrir={abrir}
          vacio={(
            <Vacio icono={FileText} titulo="Aún no hay documentos" detalle="Se crean solos al registrar una compra, una venta o una devolución.">
              <Boton variante="primario" href="/facturacion">Registrar una compra</Boton>
            </Vacio>
          )}
        />
      </ListaConTabla>

      <ViewDocModal isOpen={ver.abierto} documento={ver.documento} familias={familias} onClose={() => setVer((v) => ({ ...v, abierto: false }))} />
    </Pagina>
  );
};

export default WarehouseIndex;
