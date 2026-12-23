// Piezas compartidas de la administración global. Las listas las pagina y filtra el servidor.
import React, { useEffect, useState } from 'react';
import { Link, router } from '@inertiajs/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import AdminLayout from '@/Layouts/AdminLayout';
import { EncabezadoPagina, Entrada, Insignia, ListaConTabla, Tabla, claseBoton } from '@/Components/kit';
import { cn } from '@/lib/utils';

export const PaginaAdmin = ({ titulo, pestana, children, ...encabezado }) => (
  <AdminLayout title={`${pestana ?? titulo} · Administración`}>
    <Entrada className="space-y-5"><EncabezadoPagina titulo={titulo} {...encabezado} />{children}</Entrada>
  </AdminLayout>
);

export const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
export const ROLES = { admin: 'Administrador', operador: 'Operador' };
export const Estado = ({ activo, si = 'Activo', no = 'Inactivo' }) => <Insignia tono={activo ? 'bien' : 'neutro'}>{activo ? si : no}</Insignia>;

/** Inicial de una empresa o iniciales de una persona. */
export const Inicial = ({ nombre, persona = false, className }) => (
  <span aria-hidden="true" className={cn('grid h-10 w-10 shrink-0 place-items-center text-sm font-bold', persona ? 'rounded-full bg-slate-200 text-slate-800' : 'rounded-control bg-marca-50 text-marca-800', className)}>
    {(nombre ?? '?').split(' ').filter(Boolean).slice(0, persona ? 2 : 1).map((x) => x[0]).join('').toUpperCase()}
  </span>
);

/** Celda de dos líneas con inicial: lo que identifica la fila. */
export const Identidad = ({ nombre, detalle, persona, href }) => (
  <div className="flex min-w-0 items-center gap-3 py-1">
    <Inicial nombre={nombre} persona={persona} />
    <div className="min-w-0">
      {href ? <Link href={href} className="block truncate font-semibold text-slate-950 hover:text-marca-700 hover:underline">{nombre}</Link> : <p className="truncate font-semibold text-slate-950">{nombre}</p>}
      <p className="truncate text-sm tabular-nums text-slate-600">{detalle}</p>
    </div>
  </div>
);

/** Filtros que viven en la URL: espera a que se deje de escribir y pide la lista al servidor. */
export const useFiltros = (ruta, inicial) => {
  const [filtros, setFiltros] = useState(inicial);
  const [cargando, setCargando] = useState(false);
  const claves = Object.keys(inicial);
  useEffect(() => {
    if (claves.every((k) => String(filtros[k]) === String(inicial[k]))) return undefined;
    const t = setTimeout(() => router.get(ruta, filtros, { preserveState: true, replace: true, preserveScroll: true, onStart: () => setCargando(true), onFinish: () => setCargando(false) }), 350);
    return () => clearTimeout(t);
  }, claves.map((k) => filtros[k])); // eslint-disable-line react-hooks/exhaustive-deps
  return { filtros, cambiar: (k) => (v) => setFiltros((f) => ({ ...f, [k]: v })), cargando };
};

const Paginas = ({ pagina }) => {
  if (!pagina || pagina.last_page <= 1) return null;
  const paso = (url, texto, icono) => (url
    ? <Link href={url} preserveScroll preserveState className={claseBoton('borde')}>{icono}{texto}</Link>
    : <span aria-disabled="true" className={cn(claseBoton('borde'), 'pointer-events-none opacity-50')}>{icono}{texto}</span>);
  return (
    <nav aria-label="Páginas" className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-5 py-3.5">
      <p className="text-sm tabular-nums text-slate-600">{pagina.from ?? 0} a {pagina.to ?? 0} de {pagina.total}</p>
      <div className="flex gap-2">
        {paso(pagina.prev_page_url, 'Anterior', <ChevronLeft className="h-[18px] w-[18px]" aria-hidden="true" />)}
        {paso(pagina.next_page_url, 'Siguiente', <ChevronRight className="order-last h-[18px] w-[18px]" aria-hidden="true" />)}
      </div>
    </nav>
  );
};

/** Lista completa: filtros, tabla en computadora, tarjetas en celular y páginas del servidor. `tarjeta(fila)` arma la del celular. */
export const Lista = ({ filtros, resumen, columnas, filas, tarjeta, pagina, cargando, buscando, vacio, className, onFila }) => (
  <ListaConTabla filtros={filtros} resumen={resumen} className={className}>
    <div className={cn('transition-opacity duration-150', cargando && 'opacity-50')} aria-busy={cargando || undefined}>
      <div className={cn(filas.length > 0 && 'hidden md:block')}>
        <Tabla columnas={columnas} datos={filas} buscando={buscando} vacio={vacio} pagination={false} onRowClicked={onFila} pointerOnHover={Boolean(onFila)} />
      </div>
      {filas.length > 0 && <ul className="divide-y divide-slate-200 border-t border-slate-200 md:hidden">{filas.map((f) => <li key={f.id} className="px-5 py-4">{tarjeta(f)}</li>)}</ul>}
    </div>
    <Paginas pagina={pagina} />
  </ListaConTabla>
);

/** Fila en el celular: quién es y su estado arriba; el detalle y las acciones debajo. */
export const TarjetaFila = ({ identidad, estado, acciones, children }) => (
  <>
    <div className="flex items-start justify-between gap-3"><div className="min-w-0 flex-1">{identidad}</div><div className="shrink-0 pt-1.5">{estado}</div></div>
    <div className="flex items-center justify-between gap-3 pl-[52px]"><div className="min-w-0 text-[15px] text-slate-700">{children}</div><div className="-mr-2 flex shrink-0">{acciones}</div></div>
  </>
);
