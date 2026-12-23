// Al entrar a vender con un turno de otro día: cerrarlo primero, para que el de hoy empiece con su monto inicial.
import React from 'react';
import { CalendarClock } from 'lucide-react';
import { cuando } from '@/Pages/Caja/utils/caja';
import Dialogo, { Boton } from './Dialogo';

const TurnoViejo = ({ abiertoEn, onCerrarTurno, onSeguir }) => (
  <Dialogo titulo="Tienes un turno sin cerrar" onCerrar={onSeguir}>
    <div className="p-5">
      <div className="flex items-start gap-4">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-800"><CalendarClock className="h-6 w-6" aria-hidden="true" /></span>
        <div className="min-w-0 text-base text-slate-700">
          <p className="font-semibold text-slate-950">Abierto desde {cuando(abiertoEn)}</p>
          <p className="mt-1">Ciérralo contando el efectivo y abre el de hoy con tu monto inicial. Si no, las ventas de hoy se mezclan con las de ese día.</p>
        </div>
      </div>
      <div className="mt-6 grid gap-2">
        <Boton onClick={onCerrarTurno} className="w-full">Cerrar ese turno</Boton>
        <Boton variante="secundario" onClick={onSeguir} className="w-full">Seguir con el mismo turno</Boton>
      </div>
    </div>
  </Dialogo>
);
export default TurnoViejo;
