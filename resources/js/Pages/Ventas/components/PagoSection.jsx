// Cobro de la venta: una o varias formas de pago, con vuelto para el efectivo.
import React from 'react';
import { Banknote, CreditCard, Landmark, Smartphone, X } from 'lucide-react';
import { formatoSoles, limpiarPrecio, resumenPagos, sugerenciasEfectivo } from '../utils/venta';

const ICONOS = { efectivo: Banknote, tarjeta: CreditCard, yape: Smartphone, plin: Smartphone, transferencia: Landmark };
const icono = (forma) => ICONOS[String(forma?.descripcion ?? '').toLowerCase()] ?? (forma?.efectivo ? Banknote : CreditCard);

let siguienteId = 1;
export const pagoNuevo = (formaId, monto = '') => ({ id: siguienteId++, forma_pago_id: formaId, monto, referencia: '' });

const PagoSection = ({ formas = [], pagos, onChange, total, errores = {} }) => {
  const resumen = resumenPagos(pagos, total, formas);
  const forma = (id) => formas.find((f) => Number(f.id) === Number(id));

  const actualizar = (id, cambios) => onChange(pagos.map((p) => (p.id === id ? { ...p, ...cambios } : p)));

  const elegirForma = (f) => {
    // Una sola línea sin monto: se cambia su forma de pago. Si no, se agrega otra por lo que falta.
    if (pagos.length === 1 && pagos[0].monto === '') {
      onChange([{ ...pagos[0], forma_pago_id: f.id }]);
      return;
    }
    if (pagos.some((p) => Number(p.forma_pago_id) === Number(f.id))) return;
    onChange([...pagos, pagoNuevo(f.id, resumen.falta > 0 ? String(resumen.falta) : '')]);
  };

  if (formas.length === 0) return null;

  return (
    <fieldset className="space-y-3">
      <legend className="text-sm font-semibold text-gray-800">Pago</legend>

      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Formas de pago">
        {formas.map((f) => {
          const Icono = icono(f);
          const activa = pagos.some((p) => Number(p.forma_pago_id) === Number(f.id));
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => elegirForma(f)}
              aria-pressed={activa}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium transition-colors duration-150 ${
                activa ? 'border-orange-500 bg-orange-50 text-orange-700' : 'border-gray-300 text-gray-700 hover:bg-gray-50'
              }`}
            >
              <Icono className="h-4 w-4" /> {f.descripcion}
            </button>
          );
        })}
      </div>

      <div className="space-y-2">
        {pagos.map((p, idx) => {
          const f = forma(p.forma_pago_id);
          const Icono = icono(f);
          const errMonto = errores[`pagos.${idx}.monto`];
          const restoSinEsta = Math.max(0, total - pagos.reduce((a, o) => a + (o.id === p.id ? 0 : Number(o.monto) || 0), 0));
          return (
            <div key={p.id} className="rounded-lg border border-gray-200 p-2.5">
              <div className="flex items-center gap-2">
                <span className="inline-flex w-32 shrink-0 items-center gap-1.5 text-sm font-medium text-gray-800">
                  <Icono className="h-4 w-4 text-gray-500" /> {f?.descripcion ?? '—'}
                </span>
                <div className="relative flex-1">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-400">S/</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    aria-label={`Monto en ${f?.descripcion ?? 'pago'}`}
                    className={`h-10 w-full rounded-lg border pl-8 pr-3 text-right tabular-nums focus:outline-none focus:ring-2 ${
                      errMonto ? 'border-red-500 focus:ring-red-500/30' : 'border-gray-300 focus:border-orange-500 focus:ring-orange-500/40'
                    }`}
                    placeholder={pagos.length === 1 ? total.toFixed(2) : '0.00'}
                    value={p.monto}
                    onChange={(e) => actualizar(p.id, { monto: limpiarPrecio(e.target.value) })}
                  />
                </div>
                {pagos.length > 1 && (
                  <button type="button" aria-label="Quitar forma de pago" onClick={() => onChange(pagos.filter((o) => o.id !== p.id))}
                    className="flex h-10 w-9 items-center justify-center rounded-lg text-gray-400 transition-colors duration-150 hover:bg-red-50 hover:text-red-600">
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
              {errMonto && <p className="mt-1 text-right text-xs text-red-600">{errMonto}</p>}

              {f?.efectivo ? (
                <div className="mt-2 flex flex-wrap justify-end gap-1.5">
                  {sugerenciasEfectivo(restoSinEsta).map((v, i) => (
                    <button key={v} type="button" onClick={() => actualizar(p.id, { monto: v.toFixed(2) })}
                      className="h-7 rounded-md bg-gray-100 px-2.5 text-xs font-medium tabular-nums text-gray-700 transition-colors duration-150 hover:bg-gray-200">
                      {i === 0 ? 'Exacto' : `S/ ${v}`}
                    </button>
                  ))}
                </div>
              ) : (
                <input
                  type="text"
                  aria-label="N.° de operación"
                  className="mt-2 h-9 w-full rounded-lg border border-gray-300 px-3 text-sm placeholder:text-gray-400 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/40"
                  placeholder="N.° de operación / voucher (opcional)"
                  maxLength={50}
                  value={p.referencia}
                  onChange={(e) => actualizar(p.id, { referencia: e.target.value })}
                />
              )}
            </div>
          );
        })}
      </div>

      <div className="space-y-1 rounded-lg bg-gray-50 px-3 py-2.5 text-sm">
        <div className="flex justify-between text-gray-600">
          <span>Recibido</span><span className="tabular-nums">{formatoSoles(resumen.recibido)}</span>
        </div>
        {resumen.falta > 0 ? (
          <div className="flex justify-between font-semibold text-red-600">
            <span>Falta</span><span className="tabular-nums">{formatoSoles(resumen.falta)}</span>
          </div>
        ) : (
          <div className="flex justify-between text-base font-bold text-green-700">
            <span>Vuelto</span><span className="tabular-nums">{formatoSoles(resumen.vuelto)}</span>
          </div>
        )}
      </div>
      {(errores.pagos || (resumen.error && resumen.falta === 0)) && (
        <p className="text-sm text-red-600" role="alert">{errores.pagos || resumen.error}</p>
      )}
    </fieldset>
  );
};

export default PagoSection;
