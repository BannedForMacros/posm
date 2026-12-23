// Barra superior: empresa, estado del turno de caja y cuenta del usuario.
import React from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import { Menu as MenuDesplegable, MenuButton, MenuItem, MenuItems } from '@headlessui/react';
import { Check, ChevronsUpDown, LogOut, Menu, Settings, Store, Wallet } from 'lucide-react';
import { cn } from '@/lib/utils';
import { foco } from './kit/base';

const ROLES = { admin: 'Administrador', operador: 'Operador', superadmin: 'Superadministrador' };
const iniciales = (n) => (n ?? 'U').split(' ').filter(Boolean).slice(0, 2).map((x) => x[0]).join('').toUpperCase();
const panel = 'z-50 rounded-xl border border-slate-200 bg-white p-1.5 text-[15px] shadow-flotante transition duration-150 ease-salida [--anchor-gap:8px] focus:outline-none data-[closed]:-translate-y-1 data-[closed]:opacity-0';
const opcion = 'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-slate-700 data-[focus]:bg-slate-100 data-[focus]:text-slate-950';

export const SelectorEmpresa = () => {
  const { auth, empresaActual } = usePage().props;
  const empresas = auth?.empresas ?? [];
  const puede = auth?.user?.is_superadmin || empresas.length > 1;
  const nombre = (
    <>
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-control bg-marca-50 text-marca-700"><Store className="h-[18px] w-[18px]" aria-hidden="true" /></span>
      <span className="min-w-0 text-left leading-tight">
        <span className="block truncate text-[15px] font-semibold text-slate-950">{empresaActual?.nombre ?? 'Sin empresa'}</span>
        {empresaActual?.ruc && <span className="block truncate text-[13px] tabular-nums text-slate-600">RUC {empresaActual.ruc}</span>}
      </span>
    </>
  );
  if (!puede) return <div className="flex min-w-0 items-center gap-2.5">{nombre}</div>;
  return (
    <MenuDesplegable as="div" className="min-w-0">
      <MenuButton className={cn('flex max-w-full items-center gap-2.5 rounded-xl py-1 pl-1 pr-2 transition-colors duration-150 hover:bg-slate-100 data-[open]:bg-slate-100', foco)} aria-label="Cambiar de empresa">
        {nombre}<ChevronsUpDown className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
      </MenuButton>
      <MenuItems transition anchor="bottom start" className={cn(panel, 'w-80 max-w-[90vw]')}>
        <div className="max-h-72 overflow-y-auto">
          {empresas.map((e) => (
            <MenuItem key={e.id}>
              <button type="button" className={opcion} onClick={() => e.id !== empresaActual?.id && router.post(`/empresa-activa/${e.id}`, {}, { preserveScroll: true })}>
                <span className="min-w-0 flex-1"><span className="block truncate font-medium text-slate-950">{e.nombre}</span><span className="block text-[13px] tabular-nums text-slate-600">RUC {e.ruc}</span></span>
                {e.id === empresaActual?.id && <Check className="h-[18px] w-[18px] text-marca-600" aria-label="Actual" />}
              </button>
            </MenuItem>
          ))}
        </div>
        {empresaActual && <MenuItem><button type="button" onClick={() => router.delete('/empresa-activa')} className={cn(opcion, 'mt-1 border-t border-slate-100')}><LogOut className="h-[18px] w-[18px] text-slate-500" aria-hidden="true" /> Salir de esta empresa</button></MenuItem>}
      </MenuItems>
    </MenuDesplegable>
  );
};

const horaDe = (iso) => new Date(iso).toLocaleTimeString('es-PE', { hour: 'numeric', minute: '2-digit' });
const esHoy = (iso) => new Date(iso).toDateString() === new Date().toDateString();

/** Turno del usuario: sin montos, porque puede ser cierre a ciegas. */
export const EstadoTurno = () => {
  const { turnoActual } = usePage().props;
  if (!turnoActual) return <Link href="/caja" className={cn('inline-flex min-h-[40px] items-center gap-2 rounded-control px-3 text-sm font-medium text-slate-600 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-950', foco)}><Wallet className="h-[18px] w-[18px]" aria-hidden="true" /><span className="hidden sm:inline">Caja sin abrir</span></Link>;
  const { caja, desde } = turnoActual;
  return (
    <Link href="/caja" className={cn('inline-flex min-h-[40px] items-center gap-2.5 rounded-control border px-3 text-sm font-medium transition-colors duration-150', esHoy(desde) ? 'border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100' : 'border-amber-300 bg-amber-50 text-amber-950 hover:bg-amber-100', foco)}>
      <span className={cn('h-2 w-2 rounded-full', esHoy(desde) ? 'bg-emerald-600' : 'bg-amber-500')} aria-hidden="true" />
      <span className="hidden sm:inline">{caja} abierta {esHoy(desde) ? `desde las ${horaDe(desde)}` : `desde el ${new Date(desde).toLocaleDateString('es-PE', { day: 'numeric', month: 'long' })}`}</span>
      <span className="sm:hidden">Abierta</span>
    </Link>
  );
};

export const MenuUsuario = () => {
  const { auth, empresaActual } = usePage().props;
  const user = auth?.user;
  return (
    <MenuDesplegable as="div">
      <MenuButton aria-label="Mi cuenta" className={cn('grid h-10 w-10 place-items-center rounded-full bg-tinta-900 text-sm font-semibold text-white transition-colors duration-150 hover:bg-tinta-700', foco)}>{iniciales(user?.name)}</MenuButton>
      <MenuItems transition anchor="bottom end" className={cn(panel, 'w-64')}>
        <div className="border-b border-slate-100 px-3 pb-3 pt-2"><p className="truncate font-semibold text-slate-950">{user?.name}</p><p className="truncate text-sm text-slate-600">{ROLES[empresaActual?.rol] ?? (user?.is_superadmin ? ROLES.superadmin : user?.email)}</p></div>
        <MenuItem><Link href="/profile" className={cn(opcion, 'mt-1')}><Settings className="h-[18px] w-[18px] text-slate-500" aria-hidden="true" /> Mi perfil</Link></MenuItem>
        <MenuItem><button type="button" onClick={() => router.post('/logout')} className={opcion}><LogOut className="h-[18px] w-[18px] text-slate-500" aria-hidden="true" /> Cerrar sesión</button></MenuItem>
      </MenuItems>
    </MenuDesplegable>
  );
};

const BarraSuperior = ({ onMenu, izquierda = <SelectorEmpresa />, derecha = <EstadoTurno /> }) => (
  <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
    <div className="flex h-16 items-center gap-2 px-3 sm:gap-3 sm:px-6">
      <button type="button" onClick={onMenu} aria-label="Abrir menú" className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-control text-slate-700 hover:bg-slate-100 lg:hidden', foco)}><Menu className="h-5 w-5" /></button>
      <div className="min-w-0 flex-1">{izquierda}</div>
      {derecha}
      <MenuUsuario />
    </div>
  </header>
);
export default BarraSuperior;
