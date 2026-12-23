// Cierre de turno: se cuentan billetes y monedas o se escribe el total. No contar no es contar cero.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import Modal from '@/Components/ui/Modal';
import { cn } from '@/lib/utils';
import { Campo, PieFormulario } from '@/Pages/ArticuloManage/components/ArticuloForm';
import { formatoSoles } from '@/Pages/Ventas/utils/venta';
import { cuando, leerMonto, pedir, redondear } from '../utils/caja';
import { AvisoError, FORMULARIO, InputMonto, TextoError, claseInput } from './comunes';

const SOLES = [200, 100, 50, 20, 10, 5, 2, 1, 0.5, 0.2, 0.1];
const etiqueta = (v) => (v >= 1 ? `S/ ${v}` : `${Math.round(v * 100)} cént.`);
const foco = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-marca-500 focus-visible:ring-offset-2';

const Linea = ({ texto, valor, signo = '' }) => (
  <div className="flex justify-between gap-3 text-slate-600">
    <dt>{texto}</dt>
    <dd className="whitespace-nowrap tabular-nums">{signo && `${signo} `}{formatoSoles(valor)}</dd>
  </div>
);

const CierreModal = ({ isOpen, turno, denominaciones, onClose, onCerrado }) => {
  const [modo, setModo] = useState('contar');
  const [cantidades, setCantidades] = useState({});
  const [total, setTotal] = useState('');
  const [sinEfectivo, setSinEfectivo] = useState(false);
  const [observacion, setObservacion] = useState('');
  const [errores, setErrores] = useState({});
  const [guardando, setGuardando] = useState(false);
  const [alDia, setAlDia] = useState(null);
  const enviando = useRef(false);
  const formRef = useRef(null);
  const id = turno?.id;

  // Al abrir se vuelve a pedir el turno: pudo haber ventas desde que se cargó la pantalla.
  useEffect(() => {
    if (!isOpen || !id) return undefined;
    setModo('contar');
    setCantidades({});
    setTotal('');
    setSinEfectivo(false);
    setObservacion('');
    setErrores({});
    setAlDia(null);
    let vigente = true;
    pedir(`/api/caja/turnos/${id}`).then((r) => { if (vigente && r.ok) setAlDia(r.data); });
    return () => { vigente = false; };
  }, [isOpen, id]);

  const actual = alDia?.id === id ? alDia : turno;
  const valores = denominaciones?.length ? denominaciones : SOLES;
  const deBilletes = useMemo(
    () => redondear(valores.reduce((a, v) => a + v * (Number(cantidades[String(v)]) || 0), 0)),
    [cantidades, valores],
  );
  // null = todavía no se ha contado.
  const contado = sinEfectivo ? 0 : modo === 'contar' ? (deBilletes > 0 ? deBilletes : null) : leerMonto(total);

  const resumen = actual?.resumen ?? {};
  const esperado = actual?.efectivo_esperado ?? resumen.efectivo_esperado ?? null;
  const veEsperado = Boolean(actual) && !actual.a_ciegas && esperado !== null;
  const diferencia = veEsperado && contado !== null ? redondear(contado - esperado) : null;
  const ajeno = actual?.es_mio === false;

  const alContar = () => {
    setSinEfectivo(false);
    setErrores((e) => ({ ...e, efectivo_contado: undefined, general: undefined }));
  };

  // Enter pasa a la siguiente casilla: nunca cierra el turno a medio contar.
  const siguienteCasilla = (e) => {
    if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return;
    e.preventDefault();
    const casillas = [...formRef.current.querySelectorAll('input, textarea')];
    casillas[casillas.indexOf(e.target) + 1]?.focus();
  };

  const cerrar = async (e) => {
    e?.preventDefault();
    if (enviando.current || !actual) return;
    if (contado === null) {
      setErrores({ efectivo_contado: 'Cuenta el efectivo de la caja. Si no hay nada, toca “No hay efectivo”.' });
      return;
    }
    if (diferencia && !observacion.trim()) {
      setErrores({ observacion: `${diferencia < 0 ? 'Faltan' : 'Sobran'} ${formatoSoles(Math.abs(diferencia))}. Explica el motivo.` });
      return;
    }
    const cuerpo = { observacion: observacion.trim() };
    if (modo === 'contar' && contado > 0) {
      cuerpo.denominaciones = Object.fromEntries(Object.entries(cantidades).filter(([, c]) => Number(c) > 0).map(([v, c]) => [v, Number(c)]));
    } else {
      cuerpo.efectivo_contado = contado;
    }
    enviando.current = true;
    setGuardando(true);
    setErrores({});
    const r = await pedir(ajeno ? `/api/caja/turnos/${id}/cerrar` : '/api/caja/cerrar', { metodo: 'POST', cuerpo });
    enviando.current = false;
    setGuardando(false);
    if (r.ok) {
      onCerrado(r.data.turno);
      return;
    }
    const { efectivo_contado, observacion: eObservacion } = r.errores;
    setErrores(efectivo_contado || eObservacion
      ? { efectivo_contado, observacion: eObservacion }
      : { general: Object.values(r.errores)[0] || r.mensaje });
    // Entró una venta mientras se contaba: se trae lo esperado de ahora.
    if (eObservacion) {
      const nuevo = await pedir(`/api/caja/turnos/${id}`);
      if (nuevo.ok) setAlDia(nuevo.data);
    }
  };

  const casilla = (v) => (
    <label key={v} className="flex items-center justify-between gap-2">
      <span className="whitespace-nowrap text-base tabular-nums text-slate-700">{etiqueta(v)}</span>
      <input
        type="text"
        inputMode="numeric"
        autoComplete="off"
        aria-label={`Cantidad de ${etiqueta(v)}`}
        placeholder="0"
        value={cantidades[String(v)] ?? ''}
        onChange={(e) => { setCantidades((p) => ({ ...p, [String(v)]: e.target.value.replace(/\D/g, '').slice(0, 5) })); alContar(); }}
        className={claseInput(false, 'mt-0 w-[72px] text-right tabular-nums sm:w-24')}
      />
    </label>
  );

  return (
    <Modal isOpen={isOpen} onClose={guardando ? () => {} : onClose} title={ajeno ? `Cerrar el turno de ${actual.cajero ?? 'otra persona'}` : 'Cerrar turno'}>
      <form ref={formRef} onSubmit={cerrar} onKeyDown={siguienteCasilla} noValidate className={cn('space-y-5 p-1', FORMULARIO)}>
        {actual && (
          <p className="text-base text-slate-600">
            {ajeno ? (
              <>Vas a cerrar <strong className="text-slate-950">{actual.caja?.nombre ?? 'la caja'}</strong>, abierta por <strong className="text-slate-950">{actual.cajero}</strong> {cuando(actual.abierto_en).replace(/\.$/, "")}. Quedará registrado que la cerraste tú.</>
            ) : (
              <>{actual.caja ? `${actual.caja.nombre}, abierta` : 'Turno abierto'} {cuando(actual.abierto_en).replace(/\.$/, "")}. Cuenta todo el efectivo, incluido el de la apertura.</>
            )}
          </p>
        )}
        <AvisoError>{errores.general}</AvisoError>

        <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1" role="radiogroup" aria-label="Forma de contar">
          {[['contar', 'Contar billetes'], ['total', 'Escribir el total']].map(([clave, texto]) => (
            <button key={clave} type="button" role="radio" aria-checked={modo === clave}
              onClick={() => { setModo(clave); alContar(); }}
              className={cn('min-h-[44px] rounded-md px-2 text-[15px] font-semibold transition-colors duration-150', foco,
                modo === clave ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600 hover:text-slate-950')}>
              {texto}
            </button>
          ))}
        </div>

        <div>
          {modo === 'contar' ? (
            <div className="grid grid-cols-2 gap-x-5 sm:gap-x-10">
              <fieldset className="min-w-0 space-y-2">
                <legend className="mb-2 text-[15px] font-semibold text-slate-950">Billetes</legend>
                {valores.filter((v) => v >= 10).map(casilla)}
              </fieldset>
              <fieldset className="min-w-0 space-y-2">
                <legend className="mb-2 text-[15px] font-semibold text-slate-950">Monedas</legend>
                {valores.filter((v) => v < 10).map(casilla)}
              </fieldset>
            </div>
          ) : (
            <label className="block">
              <span className="font-medium text-slate-700">Total de efectivo en la caja</span>
              <InputMonto grande valor={total} error={errores.efectivo_contado} onCambio={(v) => { setTotal(v); alContar(); }} />
            </label>
          )}
          <button type="button" aria-pressed={sinEfectivo}
            onClick={() => {
              setSinEfectivo((v) => !v);
              setCantidades({});
              setTotal('');
              setErrores((e) => ({ ...e, efectivo_contado: undefined }));
            }}
            className={cn('mt-4 min-h-[44px] w-full rounded-lg border px-4 text-[15px] font-semibold transition-colors duration-150', foco,
              sinEfectivo ? 'border-marca-600 bg-marca-50 text-marca-900' : 'border-slate-300 text-slate-700 hover:bg-slate-50')}>
            {sinEfectivo ? 'No hay efectivo: se cierra con S/ 0.00' : 'No hay efectivo'}
          </button>
          <TextoError>{errores.efectivo_contado}</TextoError>
        </div>

        <dl className="space-y-1.5 border-t border-slate-200 pt-4 text-base">
          {veEsperado && (
            <>
              <Linea texto="Apertura" valor={actual.monto_apertura} />
              <Linea texto="Ventas en efectivo" signo="+" valor={resumen.efectivo_ventas} />
              {resumen.cobranzas_efectivo > 0 && <Linea texto="Deudas cobradas en efectivo" signo="+" valor={resumen.cobranzas_efectivo} />}
              <Linea texto="Ingresos" signo="+" valor={resumen.ingresos} />
              <Linea texto="Retiros" signo="−" valor={resumen.retiros} />
              <div className="flex justify-between gap-3 border-t border-slate-200 pt-2 font-semibold text-slate-950">
                <dt>Debe haber</dt><dd className="whitespace-nowrap tabular-nums">{formatoSoles(esperado)}</dd>
              </div>
            </>
          )}
          <div className="flex items-baseline justify-between gap-3 font-semibold text-slate-950">
            <dt>Contaste</dt>
            <dd className={cn('whitespace-nowrap tabular-nums', contado === null ? 'font-normal text-slate-500' : 'text-xl')}>
              {contado === null ? 'Aún no cuentas' : formatoSoles(contado)}
            </dd>
          </div>
          {diferencia !== null && (
            <div className={cn('flex justify-between gap-3 text-lg font-bold',
              diferencia === 0 ? 'text-green-700' : diferencia < 0 ? 'text-red-700' : 'text-amber-700')}>
              <dt>{diferencia === 0 ? 'Cuadra' : diferencia < 0 ? 'Falta' : 'Sobra'}</dt>
              <dd className="whitespace-nowrap tabular-nums">{diferencia === 0 ? 'Sin diferencia' : formatoSoles(Math.abs(diferencia))}</dd>
            </div>
          )}
        </dl>

        <Campo label="Observación" requerido={Boolean(diferencia)} error={errores.observacion}
          ayuda={diferencia ? 'Explica a qué se debe la diferencia' : 'Opcional'}>
          <textarea rows={2} maxLength={500} value={observacion} aria-invalid={Boolean(errores.observacion)}
            className={claseInput(errores.observacion, 'h-auto py-2')}
            onChange={(e) => { setObservacion(e.target.value); setErrores((p) => ({ ...p, observacion: undefined })); }} />
        </Campo>

        <div className="pie">
          <PieFormulario onCancelar={onClose} onGuardar={cerrar} guardando={guardando}
            textoGuardar={contado === null ? 'Cerrar turno' : `Cerrar turno con ${formatoSoles(contado)}`} />
        </div>
      </form>
    </Modal>
  );
};

export default CierreModal;
