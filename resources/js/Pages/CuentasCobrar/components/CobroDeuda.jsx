// Cobra una deuda, completa o en parte. El dinero entra al turno de quien cobra.
import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, LockKeyhole, Printer } from 'lucide-react';
import { AvisoError, Boton, Campo, Modal, TextoError, claseInput, foco } from '@/Components/kit';
import { cn } from '@/lib/utils';
import { InputMonto } from '@/Pages/Caja/components/comunes';
import { conMouse, escribirMonto, leerMonto, pedir, redondear } from '@/Pages/Caja/utils/caja';
import { nuevaClave } from '@/Pages/Pos/utils/pos';
import { formatoSoles } from '@/Pages/Ventas/utils/venta';

export const imprimirRecibo = (id) => window.open(`/cuentas-cobrar/cobranzas/${id}/imprimir`);

const CobroDeuda = ({ deuda: actual, formas, turnoAbierto, onClose, onCobrado }) => {
  const [monto, setMonto] = useState('');
  const [forma, setForma] = useState(null);
  const [referencia, setReferencia] = useState('');
  const [errores, setErrores] = useState({});
  const [guardando, setGuardando] = useState(false);
  const [hecho, setHecho] = useState(null);
  const enviando = useRef(false);
  const clave = useRef(null);
  // Al cerrar se conserva la última deuda mientras la ventana termina de salir.
  const ultima = useRef(null);
  if (actual) ultima.current = actual;
  const deuda = ultima.current;
  const abierto = Boolean(actual);
  const id = actual?.cuenta.id;
  const saldo = deuda?.cuenta.saldo ?? 0;

  // Una clave por apertura: si se corta la conexión y se reintenta, no se cobra dos veces.
  useEffect(() => {
    if (!id) return;
    clave.current = nuevaClave();
    setMonto(escribirMonto(saldo));
    setForma(formas.find((f) => f.efectivo)?.id ?? formas[0]?.id ?? null);
    setReferencia('');
    setErrores({});
    setHecho(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const valor = leerMonto(monto);
  const elegida = formas.find((f) => f.id === forma);
  const queda = valor !== null ? redondear(saldo - valor) : null;
  const pasado = queda !== null && queda < 0;

  const cobrar = async (e) => {
    e?.preventDefault();
    if (enviando.current) return;
    if (!valor) { setErrores({ monto: 'Escribe cuánto te paga.' }); return; }
    if (pasado) { setErrores({ monto: `Solo debe ${formatoSoles(saldo)}.` }); return; }
    enviando.current = true;
    setGuardando(true);
    setErrores({});
    const r = await pedir(`/api/cuentas-cobrar/${id}/cobrar`, {
      metodo: 'POST',
      cuerpo: { forma_pago_id: forma, monto: valor, referencia: elegida?.efectivo ? null : referencia.trim() || null, clave: clave.current },
    });
    enviando.current = false;
    setGuardando(false);
    if (r.ok) {
      setHecho(r.data);
      onCobrado(r.data);
      return;
    }
    const { monto: eMonto, forma_pago_id: eForma, referencia: eReferencia } = r.errores;
    if (r.errores.clave || r.errores.cuenta) onCobrado(null); // la deuda cambió: se trae como está ahora
    setErrores(eMonto || eForma || eReferencia ? { monto: eMonto, forma: eForma, referencia: eReferencia }
      : { turno: r.errores.turno, general: r.errores.turno ? undefined : Object.values(r.errores)[0] || r.mensaje, reintentar: r.status === 0 });
  };

  const sinTurno = !hecho && (!turnoAbierto || Boolean(errores.turno));

  const cuerpo = () => {
    if (!deuda) return null;
    if (hecho) {
      return (
        <div className="py-4 text-center" aria-live="polite">
          <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-acento-50 text-acento-700"><CheckCircle2 className="h-8 w-8" aria-hidden="true" /></span>
          <p className="mt-4 text-2xl font-bold tracking-tight tabular-nums text-slate-950">Cobraste {formatoSoles(hecho.cobranza.monto)}</p>
          <p className="mx-auto mt-1 max-w-md text-slate-600">
            {deuda.cliente.nombre}, venta {hecho.cuenta.comprobante}. {hecho.cuenta.saldo > 0 ? <>Le queda por pagar <strong className="tabular-nums text-slate-950">{formatoSoles(hecho.cuenta.saldo)}</strong>.</> : 'Esa venta quedó pagada.'}
          </p>
        </div>
      );
    }
    if (sinTurno) {
      return (
        <div className="flex items-start gap-4">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-800"><LockKeyhole className="h-5 w-5" aria-hidden="true" /></span>
          <p className="pt-0.5 text-slate-700">Lo que cobres entra a tu caja y se cuenta en el cierre, así que necesitas un turno abierto.</p>
        </div>
      );
    }
    return (
      <form id="form-cobro" onSubmit={cobrar} noValidate className="space-y-5">
        <div className="flex items-baseline justify-between gap-4 rounded-tarjeta bg-slate-100 px-4 py-3">
          <span className="text-slate-600">Debe de esta venta</span>
          <strong className="whitespace-nowrap text-xl font-bold tabular-nums text-slate-950">{formatoSoles(saldo)}</strong>
        </div>

        <div>
          <Campo etiqueta="¿Cuánto te paga?" error={errores.monto}>
            <InputMonto grande valor={monto} error={errores.monto} autoFocus={conMouse()} onFocus={(e) => e.target.select()}
              onCambio={(v) => { setMonto(v); setErrores((p) => ({ ...p, monto: undefined })); }} />
          </Campo>
          <div className="mt-1 flex min-h-[40px] flex-wrap items-center justify-between gap-x-4">
            <p className={cn('text-sm', pasado ? 'font-medium text-red-700' : 'text-slate-600')} aria-live="polite">
              {valor ? (pasado ? `Es más de lo que debe (${formatoSoles(saldo)}).` : queda === 0 ? 'Paga todo lo que debe.' : `Le quedará por pagar ${formatoSoles(queda)}.`) : 'Puede pagar todo o una parte.'}
            </p>
            {valor !== saldo && <Boton tamano="sm" variante="suave" className="-mr-3 text-marca-700" onClick={() => { setMonto(escribirMonto(saldo)); setErrores((p) => ({ ...p, monto: undefined })); }}>Paga todo</Boton>}
          </div>
        </div>

        <div>
          <p className="text-sm font-medium text-slate-800">¿Cómo te paga?</p>
          <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Forma de pago">
            {formas.map((f) => (
              <button key={f.id} type="button" role="radio" aria-checked={f.id === forma} onClick={() => { setForma(f.id); setErrores((p) => ({ ...p, forma: undefined })); }}
                className={cn('min-h-[46px] rounded-control border px-2 font-semibold transition-colors duration-150', foco,
                  f.id === forma ? 'border-marca-600 bg-marca-50 text-marca-900' : 'border-slate-300 text-slate-700 hover:bg-slate-50')}>
                {f.descripcion}
              </button>
            ))}
          </div>
          <TextoError>{errores.forma}</TextoError>
        </div>

        {elegida && !elegida.efectivo && (
          <Campo etiqueta="Número de operación" opcional error={errores.referencia} ayuda="Sirve para ubicar el pago después.">
            <input type="text" maxLength={50} value={referencia} autoComplete="off" className={claseInput(errores.referencia)}
              onChange={(e) => { setReferencia(e.target.value); setErrores((p) => ({ ...p, referencia: undefined })); }} />
          </Campo>
        )}

        <AvisoError>{errores.general && `${errores.general}${errores.reintentar ? ' Puedes tocar Cobrar otra vez: no se cobrará dos veces.' : ''}`}</AvisoError>
      </form>
    );
  };

  const pie = hecho ? (
    <>
      <Boton icono={Printer} onClick={() => imprimirRecibo(hecho.cobranza.id)}>Imprimir recibo</Boton>
      <Boton variante="primario" onClick={onClose}>Listo</Boton>
    </>
  ) : sinTurno ? (
    <>
      <Boton onClick={onClose}>Cancelar</Boton>
      <Boton variante="primario" href="/caja">Ir a abrir mi caja</Boton>
    </>
  ) : (
    <>
      <Boton onClick={onClose} disabled={guardando}>Cancelar</Boton>
      <Boton type="submit" form="form-cobro" variante="cobrar" cargando={guardando}>{guardando ? 'Cobrando' : valor ? `Cobrar ${formatoSoles(valor)}` : 'Cobrar'}</Boton>
    </>
  );

  return (
    <Modal abierto={abierto} onCerrar={onClose} bloqueado={guardando} ancho={sinTurno ? 'sm' : 'md'} pie={pie}
      titulo={hecho ? 'Cobro registrado' : sinTurno ? 'Primero abre tu turno de caja' : 'Cobrar deuda'}
      detalle={!hecho && deuda ? `${deuda.cliente.nombre}, venta ${deuda.cuenta.comprobante}` : undefined}>
      {cuerpo()}
    </Modal>
  );
};

export default CobroDeuda;
