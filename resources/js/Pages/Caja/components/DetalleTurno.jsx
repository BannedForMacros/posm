// Resumen de un turno: efectivo, formas de pago y movimientos. A ciegas no existe lo esperado y no se nombra.
import React from 'react';
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatoSoles } from '@/Pages/Ventas/utils/venta';
import { fechaHora } from '../utils/caja';
import { Diferencia } from './comunes';

export const FormasPago = ({ resumen }) => {
  const formas = (resumen?.formas ?? []).filter((f) => f.monto > 0 || f.operaciones > 0);
  if (formas.length === 0) return <p className="py-3 text-[15px] text-slate-600">Todavía no hay cobros en este turno.</p>;
  return (
    <table className="w-full text-[15px]">
      <thead className="sr-only"><tr><th>Forma de pago</th><th>Cobros</th><th>Monto</th></tr></thead>
      <tbody className="divide-y divide-slate-100">
        {formas.map((f) => (
          <tr key={f.id}>
            <td className="py-2.5 text-slate-950">{f.descripcion}</td>
            <td className="px-3 py-2.5 text-right tabular-nums text-slate-600">{f.operaciones} {f.operaciones === 1 ? 'cobro' : 'cobros'}</td>
            <td className="whitespace-nowrap py-2.5 text-right font-medium tabular-nums text-slate-950">{formatoSoles(f.monto)}</td>
          </tr>
        ))}
      </tbody>
      {resumen?.total !== undefined && (
        <tfoot>
          <tr className="border-t border-slate-300 font-semibold text-slate-950">
            <td className="py-2.5" colSpan={2}>Total vendido</td>
            <td className="whitespace-nowrap py-2.5 text-right tabular-nums">{formatoSoles(resumen.total)}</td>
          </tr>
        </tfoot>
      )}
    </table>
  );
};

export const Movimientos = ({ movimientos }) => {
  if (!movimientos?.length) return <p className="py-3 text-[15px] text-slate-600">No hay ingresos ni retiros en este turno.</p>;
  return (
    <ul className="divide-y divide-slate-100">
      {movimientos.map((m) => {
        const retiro = m.tipo === 'retiro';
        const Icono = retiro ? ArrowUpRight : ArrowDownLeft;
        return (
          <li key={m.id} className="flex items-start gap-3 py-2.5 text-[15px]">
            <Icono className="mt-0.5 h-[18px] w-[18px] shrink-0 text-slate-500" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="break-words text-slate-950">{m.motivo}</p>
              <p className="text-slate-600">{retiro ? 'Retiro' : 'Ingreso'}, {fechaHora(m.fecha)}{m.usuario ? `, ${m.usuario}` : ''}</p>
            </div>
            <span className="whitespace-nowrap font-medium tabular-nums text-slate-950">{retiro ? '−' : '+'} {formatoSoles(m.monto)}</span>
          </li>
        );
      })}
    </ul>
  );
};

const Dato = ({ nombre, children }) => (
  <div>
    <dt className="text-slate-600">{nombre}</dt>
    <dd className="font-medium tabular-nums text-slate-950">{children}</dd>
  </div>
);

const DetalleTurno = ({ turno, className }) => {
  const r = turno.resumen ?? {};
  const cerrado = turno.estado === 'cerrado';
  const esperado = turno.efectivo_esperado ?? r.efectivo_esperado ?? null;
  const ve = !turno.a_ciegas;

  return (
    <div className={cn('space-y-6 text-[15px]', className)}>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
        <Dato nombre="Caja">{turno.caja?.nombre ?? 'Sin caja asignada'}</Dato>
        <Dato nombre="Cajero">{turno.cajero ?? '—'}</Dato>
        <Dato nombre="Ventas">{r.ventas ?? 0}</Dato>
        <Dato nombre="Abrió">{fechaHora(turno.abierto_en)}</Dato>
        <Dato nombre="Cerró">{cerrado ? fechaHora(turno.cerrado_en) : 'Sigue abierto'}</Dato>
        {turno.cerrado_por && <Dato nombre="Lo cerró">{turno.cerrado_por}</Dato>}
        <Dato nombre="Apertura">{formatoSoles(turno.monto_apertura)}</Dato>
        {ve && r.efectivo_ventas !== undefined && <Dato nombre="Ventas en efectivo">{formatoSoles(r.efectivo_ventas)}</Dato>}
        {r.ingresos !== undefined && <Dato nombre="Ingresos">{formatoSoles(r.ingresos)}</Dato>}
        {r.retiros !== undefined && <Dato nombre="Retiros">{formatoSoles(r.retiros)}</Dato>}
        {ve && esperado !== null && <Dato nombre="Debe haber">{formatoSoles(esperado)}</Dato>}
        {turno.efectivo_contado !== null && turno.efectivo_contado !== undefined && <Dato nombre="Contado">{formatoSoles(turno.efectivo_contado)}</Dato>}
        {ve && turno.diferencia !== null && turno.diferencia !== undefined && <Dato nombre="Diferencia"><Diferencia valor={turno.diferencia} /></Dato>}
      </dl>

      {r.formas && (
        <section>
          <h3 className="mb-1 text-base font-semibold text-slate-950">Cobros por forma de pago</h3>
          <FormasPago resumen={r} />
        </section>
      )}
      {r.movimientos?.length > 0 && (
        <section>
          <h3 className="mb-1 text-base font-semibold text-slate-950">Ingresos y retiros</h3>
          <Movimientos movimientos={r.movimientos} />
        </section>
      )}
      {turno.observacion && (
        <section>
          <h3 className="mb-1 text-base font-semibold text-slate-950">Observación</h3>
          <p className="whitespace-pre-line break-words text-slate-700">{turno.observacion}</p>
        </section>
      )}
    </div>
  );
};

export default DetalleTurno;
