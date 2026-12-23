import React from 'react';
import { Link } from '@inertiajs/react';
import { ArrowLeftRight, LockKeyhole, LogOut } from 'lucide-react';
import { cn } from '@/lib/utils';

const accion =
  'inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-lg px-3 text-[15px] font-medium text-slate-200 transition-colors duration-150 hover:bg-slate-800 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-marca-400';

const BarraSuperior = ({ empresa, caja, cajero, conTurno, onMovimiento, onCerrarTurno }) => (
  <header className="flex h-14 shrink-0 items-center gap-1 bg-slate-950 pl-4 pr-1.5 text-white sm:gap-2">
    <div className="mr-auto min-w-0 leading-tight">
      <p className="truncate text-base font-bold">{empresa}</p>
      <p className="truncate text-sm text-slate-300">{caja ? `${caja}, ${cajero}` : cajero}</p>
    </div>
    {conTurno && (
      <>
        <button type="button" onClick={onMovimiento} className={accion} aria-label="Ingreso o retiro de efectivo">
          <ArrowLeftRight className="h-5 w-5" /> <span className="hidden md:inline">Ingreso/retiro</span>
        </button>
        <button type="button" onClick={onCerrarTurno} className={accion} aria-label="Cerrar turno">
          <LockKeyhole className="h-5 w-5" /> <span className="hidden md:inline">Cerrar turno</span>
        </button>
      </>
    )}
    <Link href="/ventas" className={cn(accion, 'text-slate-300')} aria-label="Salir del punto de venta">
      <LogOut className="h-5 w-5" /> <span className="hidden md:inline">Salir</span>
    </Link>
  </header>
);

export default BarraSuperior;
