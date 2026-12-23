// Página del sistema: menú, barra superior, encabezado y contenido con el mismo ritmo en todas.
import React from 'react';
import { Head, Link } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import MainLayout from '@/Layouts/MainLayout';
import { cn } from '@/lib/utils';
import { Entrada, claseTarjeta } from './base';

export const EncabezadoPagina = ({ titulo, descripcion, acciones, volver, className }) => (
  <div className={cn('flex flex-wrap items-end justify-between gap-x-6 gap-y-3', className)}>
    <div className="min-w-0">
      {volver && <Link href={volver.href} className="mb-1 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-marca-700"><ArrowLeft className="h-4 w-4" aria-hidden="true" />{volver.nombre}</Link>}
      <h1 className="text-[26px] font-bold leading-tight tracking-[-0.02em] text-slate-950">{titulo}</h1>
      {descripcion && <p className="mt-0.5 max-w-3xl text-slate-600">{descripcion}</p>}
    </div>
    {acciones && <div className="flex w-full flex-wrap items-center gap-2 max-sm:[&>*]:flex-1 sm:w-auto">{acciones}</div>}
  </div>
);

/** Barra de búsqueda y filtros + tabla, en una sola tarjeta. */
export const ListaConTabla = ({ filtros, resumen, children, className }) => (
  <section className={cn(claseTarjeta, 'min-w-0 overflow-hidden', className)}>
    {(filtros || resumen) && (
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <div className="flex w-full min-w-0 flex-wrap items-center gap-2 md:w-auto">{filtros}</div>
        {resumen && <p className="text-sm tabular-nums text-slate-600">{resumen}</p>}
      </div>
    )}
    {children}
  </section>
);

const Pagina = ({ titulo, pestana, descripcion, acciones, volver, children, className }) => (
  <MainLayout>
    <Head title={pestana ?? titulo} />
    <Entrada className={cn('space-y-5', className)}>
      <EncabezadoPagina titulo={titulo} descripcion={descripcion} acciones={acciones} volver={volver} />
      {children}
    </Entrada>
  </MainLayout>
);
export default Pagina;
