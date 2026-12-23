import React, { useState } from 'react';
import { Link, router } from '@inertiajs/react';
import { MapPin, Pencil, Plus, Power } from 'lucide-react';
import { Acciones, Boton, BotonIcono, Buscador, Selector, Vacio } from '@/Components/kit';
import { Estado, Lista, PaginaAdmin, plural, useFiltros } from '../components/comunes';
import LocalFormModal from './components/LocalFormModal';

const Local = ({ local }) => <div className="min-w-0 py-1"><p className="truncate font-semibold text-slate-950">{local.nombre}</p><p className="truncate text-sm text-slate-600">{local.direccion || 'Sin dirección'}</p></div>;
const Empresa = ({ local }) => (local.empresa_id
  ? <div className="min-w-0"><Link href={`/admin/empresas/${local.empresa_id}`} className="block truncate text-slate-950 hover:text-marca-700 hover:underline">{local.empresa_nombre}</Link><p className="text-sm tabular-nums text-slate-600">RUC {local.empresa_ruc}</p></div>
  : <span className="text-slate-500">Sin empresa</span>);

export default function LocalesIndex({ locales, empresas, filters }) {
  const { filtros, cambiar, cargando } = useFiltros('/admin/locales', { search: filters.search ?? '', empresa_id: filters.empresa_id ?? '', estado: filters.estado ?? 'todos' });
  const [ventana, setVentana] = useState(null); // null | {} (nuevo) | local

  const acciones = (l) => (
    <>
      <BotonIcono icono={Pencil} etiqueta={`Editar ${l.nombre}`} onClick={() => setVentana(l)} />
      <BotonIcono icono={Power} etiqueta={`${l.estado ? 'Desactivar' : 'Activar'} ${l.nombre}`} onClick={() => router.patch(`/admin/locales/${l.id}/estado`, {}, { preserveScroll: true })} />
    </>
  );
  const columnas = [
    { name: 'Local', grow: 3, cell: (l) => <Local local={l} /> },
    { name: 'Empresa', grow: 2, cell: (l) => <Empresa local={l} /> },
    { name: 'Estado', width: '130px', cell: (l) => <Estado activo={l.estado} /> },
    { name: 'Desde', width: '130px', hide: 'lg', selector: (l) => l.created_at },
    { name: '', width: '125px', cell: (l) => <Acciones>{acciones(l)}</Acciones> },
  ];

  return (
    <PaginaAdmin titulo="Locales" descripcion="Las tiendas o sucursales de todas las empresas." acciones={<Boton variante="primario" icono={Plus} onClick={() => setVentana({})}>Nuevo local</Boton>}>
      <Lista columnas={columnas} filas={locales.data} pagina={locales} cargando={cargando}
        resumen={plural(locales.total, 'local', 'locales')} buscando={Boolean(filters.search || filters.empresa_id) || (filters.estado ?? 'todos') !== 'todos'}
        vacio={<Vacio icono={MapPin} titulo="Aún no hay locales" detalle="Crea el primero y dile de qué empresa es."><Boton variante="primario" icono={Plus} onClick={() => setVentana({})}>Nuevo local</Boton></Vacio>}
        filtros={(
          <>
            <Buscador valor={filtros.search} onCambio={cambiar('search')} placeholder="Buscar por nombre o dirección" />
            <Selector aria-label="Empresa" valor={filtros.empresa_id} onCambio={cambiar('empresa_id')} className="w-full sm:w-auto sm:max-w-[260px]"><option value="">Todas las empresas</option>{empresas.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}</Selector>
            <Selector aria-label="Estado" valor={filtros.estado} onCambio={cambiar('estado')} opciones={[{ valor: 'todos', nombre: 'Estado: todos' }, { valor: 'activos', nombre: 'Solo activos' }, { valor: 'inactivos', nombre: 'Solo inactivos' }]} className="min-w-0 flex-1 sm:flex-none" />
          </>
        )}
        tarjeta={(l) => (
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1"><Local local={l} /><div className="mt-1.5"><Empresa local={l} /></div></div>
            <div className="flex shrink-0 flex-col items-end gap-2 pt-1"><Estado activo={l.estado} /><div className="-mr-2 flex">{acciones(l)}</div></div>
          </div>
        )} />
      <LocalFormModal open={ventana !== null} onClose={() => setVentana(null)} local={ventana?.id ? ventana : null} empresas={empresas} />
    </PaginaAdmin>
  );
}
