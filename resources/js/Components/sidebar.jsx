// Menú de la empresa: Vender siempre a la mano y lo demás agrupado por tarea.
import React, { useEffect, useState } from 'react';
import { Link, usePage } from '@inertiajs/react';
import { ChevronDown, ScanBarcode, ShieldCheck } from 'lucide-react';
import { cn } from '@/lib/utils';
import MenuLateral, { EnlaceMenu, focoOscuro } from './MenuLateral';
import { GRUPOS, INICIO, esActiva } from './navegacion';

const CLAVE = 'menuGrupos';
const leer = () => { try { return JSON.parse(localStorage.getItem(CLAVE)) ?? {}; } catch { return {}; } };

export default function Sidebar({ collapsed: plegado, onToggleCollapse, mobileOpen, onCloseMobile }) {
  const { url, props: { auth, empresaActual } } = usePage();
  const ruta = url.split('?')[0];
  const administra = ['admin', 'superadmin'].includes(empresaActual?.rol);
  const visibles = (items) => items.filter((i) => !i.soloAdmin || administra);
  const [abiertos, setAbiertos] = useState(() => ({ vender: true, productos: true, ...leer() }));
  useEffect(() => { localStorage.setItem(CLAVE, JSON.stringify(abiertos)); }, [abiertos]);

  // El grupo de la página actual siempre se muestra abierto al entrar.
  useEffect(() => {
    const grupo = GRUPOS.find((g) => g.items.some((i) => esActiva(ruta, i.href)));
    if (grupo) setAbiertos((a) => (a[grupo.clave] ? a : { ...a, [grupo.clave]: true }));
  }, [ruta]);

  const enlace = (i) => <EnlaceMenu key={i.href} {...i} activo={esActiva(ruta, i.href) && !(i.href === '/caja' && ruta.startsWith('/cajas'))} plegado={plegado} onNavegar={onCloseMobile} />;

  return (
    <MenuLateral plegado={plegado} onPlegar={onToggleCollapse} abierto={mobileOpen} onCerrar={onCloseMobile} destacado={(
      <Link href="/pos" title={plegado ? 'Vender' : undefined} className={cn('flex min-h-[48px] items-center gap-3 rounded-control bg-marca-600 px-3.5 text-base font-semibold text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.18)] transition-[background-color,transform] duration-150 hover:bg-marca-500 motion-safe:active:scale-[0.98]', focoOscuro, plegado && 'lg:justify-center lg:px-0')}>
        <ScanBarcode className="h-[22px] w-[22px] shrink-0" aria-hidden="true" /><span className={cn(plegado && 'lg:sr-only')}>Vender</span>
      </Link>
    )}>
      <div className="space-y-0.5">{visibles(INICIO).map(enlace)}</div>
      {GRUPOS.map((g) => {
        const items = visibles(g.items);
        const abierto = Boolean(abiertos[g.clave]);
        return (
          <div key={g.clave} className="mt-3 border-t border-white/10 pt-3">
            <button type="button" aria-expanded={abierto} onClick={() => setAbiertos((a) => ({ ...a, [g.clave]: !abierto }))}
              className={cn('flex min-h-[34px] w-full items-center justify-between rounded-lg px-3 text-sm font-medium text-slate-400 transition-colors duration-150 hover:text-white', focoOscuro, plegado && 'lg:hidden')}>
              {g.nombre}<ChevronDown className={cn('h-4 w-4 transition-transform duration-200', !abierto && '-rotate-90')} aria-hidden="true" />
            </button>
            <div className={cn('mt-0.5 space-y-0.5', !abierto && 'hidden', plegado && 'lg:!block lg:mt-0')}>{items.map(enlace)}</div>
          </div>
        );
      })}
      {auth?.user?.is_superadmin && <div className="mt-3 border-t border-white/10 pt-3"><EnlaceMenu href="/admin" nombre="Administración" icono={ShieldCheck} plegado={plegado} onNavegar={onCloseMobile} /></div>}
    </MenuLateral>
  );
}
