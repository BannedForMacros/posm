// Resumen de un turno: efectivo, formas de pago y movimientos. A ciegas no existe lo esperado y no se nombra.
import React from 'react';
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatoSoles } from '@/Pages/Ventas/utils/venta';
import { fechaHora } from '../utils/caja';
import { Diferencia } from './comunes';

/** Forma de pago, cuántos cobros y monto; suma al pie si hay `total`. */
const Montos = ({ filas, total, unidad = ['cobro', 'cobros'] }) => (
  <table className="w-full">
    <thead className="sr-only"><tr><th>Forma de pago</th><th>Monto</th></tr></thead>
    <tbody className="divide-y divide-slate-100">
      {filas.map((f) => (
        <tr key={f.id}>
          <td className="py-2.5 pr-3 text-slate-950">{f.descripcion}{f.credito && <span className="text-slate-600"> (por cobrar)</span>}<span className="block text-sm tabular-nums text-slate-600">{f.operaciones} {f.operaciones === 1 ? unidad[0] : unidad[1]}</span></td>
          <td className="whitespace-nowrap py-2.5 text-right font-semibold tabular-nums text-slate-950">{formatoSoles(f.monto)}</td>
        </tr>
      ))}
    </tbody>
    {total && (
      <tfoot>
        <tr className="border-t border-slate-300 font-semibold text-slate-950"><td className="py-2.5">{total[0]}</td><td className="whitespace-nowrap py-2.5 text-right tabular-nums">{formatoSoles(total[1])}</td></tr>
      </tfoot>
    )}
  </table>
);

export const FormasPago = ({ resumen, sinTotal = false }) => {
  const formas = (resumen?.formas ?? []).filter((f) => f.monto > 0 || f.operaciones > 0);
  if (formas.length === 0) return <p className="py-3 text-slate-600">Todavía no hay ventas en este turno.</p>;
  return <Montos filas={formas} total={!sinTotal && resumen?.total !== undefined ? ['Total vendido', resumen.total] : null} />;
};

/** Deudas de ventas anteriores que se cobraron en el turno. Los turnos cerrados antes de existir no las traen. */
export const Cobranzas = ({ filas = [], total = 'Total cobrado de deudas', unidad }) => (filas.length === 0 ? null
  : <Montos filas={filas} unidad={unidad} total={[total, filas.reduce((a, f) => a + f.monto, 0)]} />);

export const Movimientos = ({ movimientos }) => {
  if (!movimientos?.length) return <p className="py-3 text-slate-600">No hay ingresos ni retiros en este turno.</p>;
  return (
    <ul className="divide-y divide-slate-100">
      {movimientos.map((m) => {
        const retiro = m.tipo === 'retiro';
        const Icono = retiro ? ArrowUpRight : ArrowDownLeft;
        return (
          <li key={m.id} className="flex items-start gap-3 py-2.5">
            <span className={cn('mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg', retiro ? 'bg-slate-100 text-slate-700' : 'bg-emerald-50 text-emerald-700')}><Icono className="h-[18px] w-[18px]" aria-hidden="true" /></span>
            <div className="min-w-0 flex-1">
              <p className="break-words text-slate-950">{m.motivo}</p>
              <p className="text-sm text-slate-600">{retiro ? 'Retiro' : 'Ingreso'}, {fechaHora(m.fecha)}{m.usuario ? `, ${m.usuario}` : ''}</p>
            </div>
            <span className="whitespace-nowrap font-semibold tabular-nums text-slate-950">{retiro ? '−' : '+'} {formatoSoles(m.monto)}</span>
          </li>
        );
      })}
    </ul>
  );
};

const Seccion = ({ titulo, className, children }) => (
  <section className={cn('min-w-0', className)}><h3 className="mb-1.5 font-semibold text-slate-950">{titulo}</h3>{children}</section>
);

const Dato = ({ nombre, children }) => (
  <div className="flex justify-between gap-4 py-2"><dt className="text-slate-600">{nombre}</dt><dd className="text-right font-medium tabular-nums text-slate-950">{children}</dd></div>
);

const Grande = ({ nombre, children }) => (
  <div className="min-w-0 bg-white px-4 py-3"><dt className="text-sm font-medium text-slate-600">{nombre}</dt><dd className="mt-0.5 whitespace-nowrap text-xl font-bold tabular-nums tracking-tight text-slate-950">{children}</dd></div>
);

const DetalleTurno = ({ turno, className }) => {
  const r = turno.resumen ?? {};
  const cerrado = turno.estado === 'cerrado';
  const esperado = turno.efectivo_esperado ?? r.efectivo_esperado ?? null;
  const ve = !turno.a_ciegas;
  const contado = turno.efectivo_contado ?? null;

  return (
    <div className={cn('space-y-6', className)}>
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-tarjeta border border-slate-200 bg-slate-200 sm:grid-flow-col sm:auto-cols-fr sm:grid-cols-none">
        {ve && r.total !== undefined ? <Grande nombre="Vendido">{formatoSoles(r.total)}</Grande> : <Grande nombre="Ventas">{r.ventas ?? 0}</Grande>}
        {ve && esperado !== null && <Grande nombre="Debía haber">{formatoSoles(esperado)}</Grande>}
        {contado !== null && <Grande nombre="Contado">{formatoSoles(contado)}</Grande>}
        {ve && turno.diferencia !== null && turno.diferencia !== undefined && <Grande nombre="Resultado"><Diferencia valor={turno.diferencia} /></Grande>}
      </dl>

      <div className="grid gap-x-10 gap-y-6 md:grid-cols-2">
        <Seccion titulo="Turno y efectivo">
          <dl className="divide-y divide-slate-100">
            <Dato nombre="Abrió">{fechaHora(turno.abierto_en)}</Dato>
            <Dato nombre="Cerró">{cerrado ? fechaHora(turno.cerrado_en) : 'Sigue abierto'}</Dato>
            {turno.cerrado_por && <Dato nombre="Lo cerró">{turno.cerrado_por}</Dato>}
            {ve && <Dato nombre="Ventas">{r.ventas ?? 0}</Dato>}
            <Dato nombre="Apertura">{formatoSoles(turno.monto_apertura)}</Dato>
            {ve && r.efectivo_ventas !== undefined && <Dato nombre="Ventas en efectivo">{formatoSoles(r.efectivo_ventas)}</Dato>}
            {ve && r.cobranzas_efectivo > 0 && <Dato nombre="Deudas cobradas en efectivo">{formatoSoles(r.cobranzas_efectivo)}</Dato>}
            {!ve && r.cobranzas_cantidad > 0 && <Dato nombre="Deudas cobradas">{r.cobranzas_cantidad}</Dato>}
            {r.ingresos !== undefined && <Dato nombre="Ingresos">{formatoSoles(r.ingresos)}</Dato>}
            {r.retiros !== undefined && <Dato nombre="Retiros">{formatoSoles(r.retiros)}</Dato>}
          </dl>
        </Seccion>
        {r.formas && <Seccion titulo="Ventas por forma de pago"><FormasPago resumen={r} /></Seccion>}
        {r.movimientos?.length > 0 && <Seccion titulo="Ingresos y retiros"><Movimientos movimientos={r.movimientos} /></Seccion>}
        {r.cobranzas?.length > 0 && <Seccion titulo="Deudas cobradas"><Cobranzas filas={r.cobranzas} /></Seccion>}
        {r.devoluciones?.length > 0 && <Seccion titulo="Dinero devuelto a clientes"><Cobranzas filas={r.devoluciones} total="Total devuelto" unidad={['devolución', 'devoluciones']} /></Seccion>}
        {turno.observacion && <Seccion titulo="Observación" className="md:col-span-2"><p className="whitespace-pre-line break-words rounded-lg bg-slate-50 px-4 py-3 text-slate-800">{turno.observacion}</p></Seccion>}
      </div>
    </div>
  );
};

export default DetalleTurno;
