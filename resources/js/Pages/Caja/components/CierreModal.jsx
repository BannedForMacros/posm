// Cierre de turno: conteo de billetes y monedas, diferencia en vivo y observación.
import React, { useEffect, useMemo, useState } from 'react';
import Modal from '@/Components/ui/Modal';
import { Campo, PieFormulario } from '@/Pages/ArticuloManage/components/ArticuloForm';
import { erroresDeServidor } from '@/Pages/ArticuloManage/utils/articulo';
import { formatoSoles } from '@/Pages/Ventas/utils/venta';

const etiqueta = (v) => (v >= 1 ? `S/ ${v}` : `${Math.round(v * 100)} cént.`);

const CierreModal = ({ isOpen, turno, denominaciones = [], onClose, onCerrado }) => {
  const [cantidades, setCantidades] = useState({});
  const [observacion, setObservacion] = useState('');
  const [errores, setErrores] = useState({});
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setCantidades({});
    setObservacion('');
    setErrores({});
  }, [isOpen]);

  const contado = useMemo(
    () => Math.round(denominaciones.reduce((a, v) => a + v * (Number(cantidades[String(v)]) || 0), 0) * 100) / 100,
    [cantidades, denominaciones]
  );
  const esperado = turno?.resumen?.efectivo_esperado ?? 0;
  const diferencia = Math.round((contado - esperado) * 100) / 100;

  const cerrar = async (e) => {
    e?.preventDefault();
    if (guardando) return;
    if (diferencia !== 0 && !observacion.trim()) {
      setErrores({ observacion: `Hay un ${diferencia < 0 ? 'faltante' : 'sobrante'} de ${formatoSoles(Math.abs(diferencia))}. Explica el motivo.` });
      return;
    }
    setGuardando(true);
    try {
      const denoms = Object.fromEntries(Object.entries(cantidades).filter(([, c]) => Number(c) > 0).map(([k, c]) => [k, Number(c)]));
      const r = await fetch('/api/caja/cerrar', {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.keys(denoms).length ? { denominaciones: denoms, observacion } : { efectivo_contado: 0, observacion }),
      });
      const data = await r.json().catch(() => ({}));
      if (r.ok) onCerrado(data.turno);
      else if (r.status === 422) setErrores(Object.keys(erroresDeServidor(data)).length ? erroresDeServidor(data) : { general: data.message });
      else setErrores({ general: data.message || `Error ${r.status}` });
    } catch {
      setErrores({ general: 'No se pudo conectar con el servidor.' });
    } finally {
      setGuardando(false);
    }
  };

  const billetes = denominaciones.filter((v) => v >= 10);
  const monedas = denominaciones.filter((v) => v < 10);

  const fila = (v) => (
    <label key={v} className="flex items-center justify-between gap-2 rounded-lg border border-gray-200 px-2.5 py-1.5">
      <span className="text-sm font-medium tabular-nums text-gray-700">{etiqueta(v)}</span>
      <span className="flex items-center gap-2">
        <span className="text-gray-400">×</span>
        <input
          type="text"
          inputMode="numeric"
          aria-label={`Cantidad de ${etiqueta(v)}`}
          className="h-9 w-16 rounded-md border border-gray-300 px-2 text-right tabular-nums focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/40"
          placeholder="0"
          value={cantidades[String(v)] ?? ''}
          onChange={(e) => setCantidades((p) => ({ ...p, [String(v)]: e.target.value.replace(/\D/g, '').slice(0, 5) }))}
        />
      </span>
    </label>
  );

  return (
    <Modal isOpen={isOpen} onClose={guardando ? () => {} : onClose} title="Cerrar turno · Arqueo de caja" size="large">
      <form onSubmit={cerrar} noValidate className="space-y-5 p-1">
        {errores.general && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{errores.general}</div>}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_300px]">
          <div className="space-y-4">
            <div>
              <p className="mb-2 text-sm font-semibold text-gray-800">Billetes</p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">{billetes.map(fila)}</div>
            </div>
            <div>
              <p className="mb-2 text-sm font-semibold text-gray-800">Monedas</p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">{monedas.map(fila)}</div>
            </div>
          </div>

          <div className="space-y-3 self-start rounded-xl bg-gray-50 p-4 text-sm">
            <div className="flex justify-between text-gray-600"><span>Apertura</span><span className="tabular-nums">{formatoSoles(turno?.monto_apertura)}</span></div>
            <div className="flex justify-between text-gray-600"><span>+ Ventas en efectivo</span><span className="tabular-nums">{formatoSoles(turno?.resumen?.efectivo_ventas)}</span></div>
            <div className="flex justify-between border-t pt-2 font-semibold text-gray-900"><span>Esperado en caja</span><span className="tabular-nums">{formatoSoles(esperado)}</span></div>
            <div className="flex justify-between font-semibold text-gray-900"><span>Contado</span><span className="tabular-nums">{formatoSoles(contado)}</span></div>
            <div className={`flex justify-between rounded-lg px-3 py-2 text-base font-bold ${
              diferencia === 0 ? 'bg-green-50 text-green-700' : diferencia < 0 ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'
            }`}>
              <span>{diferencia === 0 ? 'Cuadrado' : diferencia < 0 ? 'Faltante' : 'Sobrante'}</span>
              <span className="tabular-nums">{formatoSoles(Math.abs(diferencia))}</span>
            </div>
          </div>
        </div>

        <Campo label="Observación" requerido={diferencia !== 0} error={errores.observacion} ayuda={diferencia === 0 ? 'Opcional' : 'Obligatoria cuando hay diferencia'}>
          <textarea
            rows={2}
            maxLength={500}
            className={`mt-1 block w-full rounded-lg border px-3 py-2 text-gray-900 focus:outline-none focus:ring-2 ${
              errores.observacion ? 'border-red-500 focus:ring-red-500/30' : 'border-gray-300 focus:border-orange-500 focus:ring-orange-500/40'
            }`}
            value={observacion}
            onChange={(e) => { setObservacion(e.target.value); setErrores((p) => ({ ...p, observacion: undefined })); }}
          />
        </Campo>

        <PieFormulario onCancelar={onClose} onGuardar={cerrar} guardando={guardando} textoGuardar={`Cerrar turno · contado ${formatoSoles(contado)}`} />
      </form>
    </Modal>
  );
};

export default CierreModal;
