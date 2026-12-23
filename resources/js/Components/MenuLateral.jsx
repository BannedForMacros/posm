// Armazón del menú lateral: logo, plegado, versión móvil. Lo usan la aplicación y la administración.
import React from 'react';
import { Link } from '@inertiajs/react';
import { PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import Marca from './kit/Marca';

export const focoOscuro = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-marca-300 focus-visible:ring-inset';

export const EnlaceMenu = ({ href, nombre, icono: Icono, activo, plegado, onNavegar }) => (
  <Link href={href} onClick={onNavegar} title={plegado ? nombre : undefined} aria-current={activo ? 'page' : undefined}
    className={cn('group flex min-h-[40px] items-center gap-3 rounded-control px-3 text-[15px] transition-colors duration-150', focoOscuro,
      activo ? 'bg-white/[0.12] font-semibold text-white' : 'font-medium text-slate-300 hover:bg-white/[0.06] hover:text-white', plegado && 'lg:justify-center lg:px-0')}>
    <Icono className={cn('h-[19px] w-[19px] shrink-0 transition-colors duration-150', activo ? 'text-acento-500' : 'text-slate-400 group-hover:text-slate-200')} strokeWidth={1.9} aria-hidden="true" />
    <span className={cn('truncate', plegado && 'lg:sr-only')}>{nombre}</span>
  </Link>
);

const MenuLateral = ({ inicio = '/dashboard', plegado, onPlegar, abierto, onCerrar, destacado, children }) => (
  <>
    {abierto && <button type="button" aria-label="Cerrar menú" onClick={onCerrar} className="fixed inset-0 z-40 bg-tinta-950/60 lg:hidden" />}
    <aside aria-label="Menú principal" className={cn('fixed inset-y-0 left-0 z-50 flex w-72 flex-col bg-tinta-950 transition-[transform,width] duration-300 ease-salida lg:translate-x-0', abierto ? 'translate-x-0' : '-translate-x-full', plegado ? 'lg:w-[76px]' : 'lg:w-64')}>
      <div className={cn('flex h-16 shrink-0 items-center justify-between px-4', plegado && 'lg:justify-center')}>
        <Link href={inicio} onClick={onCerrar} aria-label="Ir al inicio" className={cn('rounded-lg', focoOscuro)}>
          <Marca claro className={cn(plegado && 'lg:hidden')} /><Marca soloIcono className={cn('hidden', plegado && 'lg:inline-flex')} />
        </Link>
        <button type="button" onClick={onCerrar} aria-label="Cerrar menú" className={cn('grid h-10 w-10 place-items-center rounded-control text-slate-300 hover:bg-white/10 lg:hidden', focoOscuro)}><X className="h-5 w-5" /></button>
      </div>
      {destacado && <div className="shrink-0 px-3 pb-3">{destacado}</div>}
      <nav className="barra-fina flex-1 overflow-y-auto overscroll-contain px-3 pb-4 [scrollbar-color:#1a3566_transparent]">{children}</nav>
      <div className="hidden shrink-0 border-t border-white/10 p-3 lg:block">
        <button type="button" onClick={onPlegar} aria-label={plegado ? 'Mostrar el menú completo' : 'Plegar el menú'} className={cn('flex min-h-[40px] w-full items-center gap-3 rounded-control px-3 text-sm font-medium text-slate-400 transition-colors duration-150 hover:bg-white/[0.06] hover:text-white', focoOscuro, plegado && 'justify-center px-0')}>
          {plegado ? <PanelLeftOpen className="h-[19px] w-[19px]" /> : <><PanelLeftClose className="h-[19px] w-[19px]" /> Plegar menú</>}
        </button>
      </div>
    </aside>
  </>
);
export default MenuLateral;
