// Formulario compacto para abrir turno (lo usan la página de Caja y "Nueva venta").
import React, { useState } from 'react';
import { LockKeyholeOpen } from 'lucide-react';
import { limpiarPrecio } from '@/Pages/Ventas/utils/venta';
import { erroresDeServidor } from '@/Pages/ArticuloManage/utils/articulo';

const AperturaCaja = ({ onAbierto, compacto = false }) => {
  const [monto, setMonto] = useState('');
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);

  const abrir = async (e) => {
    e?.preventDefault();
    e?.stopPropagation();
    if (guardando) return;
    setGuardando(true);
    setError('');
    try {
      const r = await fetch('/api/caja/abrir', {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ monto_apertura: monto === '' ? 0 : Number(monto) }),
      });
      const data = await r.json().catch(() => ({}));
      if (r.ok) onAbierto(data.turno);
      else setError(erroresDeServidor(data).monto_apertura || data.message || `Error ${r.status}`);
    } catch {
      setError('No se pudo conectar con el servidor.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className={`rounded-xl border border-orange-200 bg-orange-50/60 ${compacto ? 'p-4' : 'p-6'}`}>
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-orange-100 text-orange-600">
          <LockKeyholeOpen className="h-5 w-5" />
        </div>
        <div className="flex-1">
          <p className="font-semibold text-gray-900">Abre tu turno de caja</p>
          <p className="text-sm text-gray-600">Indica con cuánto efectivo empiezas (sencillo). Las ventas se suman a este turno para el arqueo.</p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-start">
            <div className="relative sm:w-48">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-400">S/</span>
              <input
                type="text"
                inputMode="decimal"
                aria-label="Monto de apertura"
                className={`h-10 w-full rounded-lg border bg-white pl-8 pr-3 text-right tabular-nums focus:outline-none focus:ring-2 ${
                  error ? 'border-red-500 focus:ring-red-500/30' : 'border-gray-300 focus:border-orange-500 focus:ring-orange-500/40'
                }`}
                placeholder="0.00"
                value={monto}
                onChange={(e) => { setMonto(limpiarPrecio(e.target.value)); setError(''); }}
                onKeyDown={(e) => { if (e.key === 'Enter') abrir(e); }}
              />
            </div>
            <button
              type="button"
              onClick={abrir}
              disabled={guardando}
              className="h-10 rounded-lg bg-orange-600 px-5 text-sm font-semibold text-white shadow-sm transition-[background-color,transform] duration-150 hover:bg-orange-700 active:scale-[0.98] disabled:opacity-60"
            >
              {guardando ? 'Abriendo…' : 'Abrir turno'}
            </button>
          </div>
          {error && <p className="mt-1 text-sm text-red-600" role="alert">{error}</p>}
        </div>
      </div>
    </div>
  );
};

export default AperturaCaja;
