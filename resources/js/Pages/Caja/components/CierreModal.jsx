// Cierre de turno: se cuentan billetes y monedas o se escribe el total. No contar no es contar cero.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Boton, Campo, Modal } from '@/Components/kit';
import { cn } from '@/lib/utils';
import { foco } from '@/Components/kit/base';
import { formatoSoles } from '@/Pages/Ventas/utils/venta';
import { cuando, leerMonto, pedir, redondear } from '../utils/caja';
import { AvisoError, InputMonto, TextoError, claseInput } from './comunes';

const SOLES = [200, 100, 50, 20, 10, 5, 2, 1, 0.5, 0.2, 0.1];
const etiqueta = (v) => (v >= 1 ? `S/ ${v}` : `${Math.round(v * 100)} cént.`);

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

  const casilla = (v) => {
    const n = Number(cantidades[String(v)]) || 0;
    return (
      <label key={v} className="flex items-center gap-3 border-b border-slate-100 py-1.5 last:border-0">
        <span className="w-[72px] shrink-0 whitespace-nowrap font-medium tabular-nums text-slate-800">{etiqueta(v)}</span>
        <input
          type="text"
          inputMode="numeric"
          autoComplete="off"
          aria-label={`Cantidad de ${etiqueta(v)}`}
          placeholder="0"
          value={cantidades[String(v)] ?? ''}
          onChange={(e) => { setCantidades((p) => ({ ...p, [String(v)]: e.target.value.replace(/\D/g, '').slice(0, 5) })); alContar(); }}
          className={claseInput(false, 'mt-0 w-20 text-right tabular-nums')}
        />
        <span className={cn('flex-1 whitespace-nowrap text-right tabular-nums', n ? 'font-medium text-slate-950' : 'text-slate-500')} aria-hidden="true">{formatoSoles(redondear(n * v))}</span>
      </label>
    );
  };

  return (
    <Modal abierto={isOpen} onCerrar={onClose} bloqueado={guardando} ancho="xl" sinRelleno
      titulo={ajeno ? `Cerrar el turno de ${actual.cajero ?? 'otra persona'}` : 'Cerrar turno'}
      detalle={actual && (ajeno
        ? `${actual.caja?.nombre ?? 'La caja'}, abierta ${cuando(actual.abierto_en)} Quedará registrado que la cerraste tú.`
        : `${actual.caja ? `${actual.caja.nombre}, abierta` : 'Abierto'} ${cuando(actual.abierto_en)} Cuenta todo el efectivo, incluido el de la apertura.`)}
      pie={(
        <>
          <Boton onClick={onClose} disabled={guardando}>Cancelar</Boton>
          <Boton type="submit" form="form-cierre" variante="primario" cargando={guardando}>{contado === null ? 'Cerrar turno' : `Cerrar turno con ${formatoSoles(contado)}`}</Boton>
        </>
      )}>
      <form id="form-cierre" ref={formRef} onSubmit={cerrar} onKeyDown={siguienteCasilla} noValidate className="grid min-h-full lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-4 p-5">
          <AvisoError>{errores.general}</AvisoError>
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-200/70 p-1" role="radiogroup" aria-label="Forma de contar">
            {[['contar', 'Contar billetes'], ['total', 'Escribir el total']].map(([clave, texto]) => (
              <button key={clave} type="button" role="radio" aria-checked={modo === clave}
                onClick={() => { setModo(clave); alContar(); }}
                className={cn('min-h-[40px] rounded-lg px-2 text-sm font-semibold transition-colors duration-150', foco,
                  modo === clave ? 'bg-white text-slate-950 shadow-[0_1px_3px_rgb(10_20_40/0.16)]' : 'text-slate-600 hover:text-slate-950')}>
                {texto}
              </button>
            ))}
          </div>

          {modo === 'contar' ? (
            <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
              <fieldset className="min-w-0">
                <legend className="mb-1 font-semibold text-slate-950">Billetes</legend>
                {valores.filter((v) => v >= 10).map(casilla)}
              </fieldset>
              <fieldset className="min-w-0">
                <legend className="mb-1 font-semibold text-slate-950">Monedas</legend>
                {valores.filter((v) => v < 10).map(casilla)}
              </fieldset>
            </div>
          ) : (
            <label className="block">
              <span className="text-sm font-medium text-slate-800">Total de efectivo en la caja</span>
              <InputMonto grande valor={total} error={errores.efectivo_contado} onCambio={(v) => { setTotal(v); alContar(); }} />
            </label>
          )}
          <Boton aria-pressed={sinEfectivo} className={cn('w-full', sinEfectivo && 'border-marca-600 bg-marca-50 text-marca-900 ring-1 ring-inset ring-marca-600 hover:border-marca-600 hover:bg-marca-50')}
            onClick={() => {
              setSinEfectivo((v) => !v);
              setCantidades({});
              setTotal('');
              setErrores((e) => ({ ...e, efectivo_contado: undefined }));
            }}>
            {sinEfectivo ? 'No hay efectivo: se cierra con S/ 0.00' : 'No hay efectivo'}
          </Boton>
          <TextoError>{errores.efectivo_contado}</TextoError>
        </div>

        <div className="min-w-0 space-y-5 border-t border-slate-200 bg-slate-50 p-5 lg:border-l lg:border-t-0">
          <div className="rounded-tarjeta bg-tinta-950 p-4 text-white">
            <p className="text-sm font-medium text-slate-300">Contaste</p>
            <p className={cn('mt-1 whitespace-nowrap font-precio font-bold leading-none tabular-nums', contado === null ? 'text-3xl text-slate-300' : 'text-5xl')} aria-live="polite">
              {contado === null ? 'Aún no cuentas' : formatoSoles(contado)}
            </p>
            {diferencia !== null && (
              <p className={cn('mt-2.5 text-base font-semibold tabular-nums', diferencia === 0 ? 'text-emerald-300' : diferencia < 0 ? 'text-red-300' : 'text-amber-300')}>
                {diferencia === 0 ? 'Cuadra, sin diferencia' : `${diferencia < 0 ? 'Falta' : 'Sobra'} ${formatoSoles(Math.abs(diferencia))}`}
              </p>
            )}
          </div>
          {veEsperado && (
            <dl className="space-y-1.5">
              <Linea texto="Apertura" valor={actual.monto_apertura} />
              <Linea texto="Ventas en efectivo" signo="+" valor={resumen.efectivo_ventas} />
              {resumen.cobranzas_efectivo > 0 && <Linea texto="Deudas cobradas en efectivo" signo="+" valor={resumen.cobranzas_efectivo} />}
              <Linea texto="Ingresos" signo="+" valor={resumen.ingresos} />
              <Linea texto="Retiros" signo="−" valor={resumen.retiros} />
              <div className="flex justify-between gap-3 border-t border-slate-300 pt-2 font-semibold text-slate-950">
                <dt>Debe haber</dt><dd className="whitespace-nowrap tabular-nums">{formatoSoles(esperado)}</dd>
              </div>
            </dl>
          )}
          <Campo etiqueta="Observación" opcional={!diferencia} error={errores.observacion} ayuda={diferencia ? 'Explica a qué se debe la diferencia.' : null}>
            <textarea rows={3} maxLength={500} value={observacion} aria-invalid={Boolean(errores.observacion)}
              className={claseInput(errores.observacion, 'h-auto py-2')}
              onChange={(e) => { setObservacion(e.target.value); setErrores((p) => ({ ...p, observacion: undefined })); }} />
          </Campo>
        </div>
      </form>
    </Modal>
  );
};

export default CierreModal;
