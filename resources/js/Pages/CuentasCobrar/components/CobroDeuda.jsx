// Cobra una deuda, completa o en parte. El dinero entra al turno de quien cobra.
import React, { useEffect, useRef, useState } from 'react';
import { Link } from '@inertiajs/react';
import { CheckCircle2, Printer } from 'lucide-react';
import Modal from '@/Components/ui/Modal';
import { cn } from '@/lib/utils';
import { Campo, PieFormulario } from '@/Pages/ArticuloManage/components/ArticuloForm';
import { AvisoError, Boton, FORMULARIO, InputMonto, TextoError, claseBoton, claseInput } from '@/Pages/Caja/components/comunes';
import { conMouse, escribirMonto, leerMonto, pedir, redondear } from '@/Pages/Caja/utils/caja';
import { nuevaClave } from '@/Pages/Pos/utils/pos';
import { formatoSoles } from '@/Pages/Ventas/utils/venta';

export const imprimirRecibo = (id) => window.open(`/cuentas-cobrar/cobranzas/${id}/imprimir`);

const foco = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-marca-500 focus-visible:ring-offset-2';

const CobroDeuda = ({ deuda, formas, turnoAbierto, onClose, onCobrado }) => {
  const [monto, setMonto] = useState('');
  const [forma, setForma] = useState(null);
  const [referencia, setReferencia] = useState('');
  const [errores, setErrores] = useState({});
  const [guardando, setGuardando] = useState(false);
  const [hecho, setHecho] = useState(null);
  const enviando = useRef(false);
  const clave = useRef(null);
  const id = deuda?.cuenta.id;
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

  const cuerpo = () => {
    if (!deuda) return null;
    if (hecho) {
      return (
        <div className="p-1" aria-live="polite">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-7 w-7 shrink-0 text-green-700" aria-hidden="true" />
            <p className="text-xl font-bold text-slate-950">Cobraste {formatoSoles(hecho.cobranza.monto)}</p>
          </div>
          <p className="mt-1 text-base text-slate-600">
            {deuda.cliente.nombre}, venta {hecho.cuenta.comprobante}. {hecho.cuenta.saldo > 0 ? <>Le queda por pagar <strong className="tabular-nums text-slate-950">{formatoSoles(hecho.cuenta.saldo)}</strong>.</> : 'Esa venta quedó pagada.'}
          </p>
          <div className="mt-6 grid gap-2 sm:grid-cols-2">
            <Boton icono={Printer} onClick={() => imprimirRecibo(hecho.cobranza.id)}>Imprimir recibo</Boton>
            <Boton variante="primario" onClick={onClose}>Listo</Boton>
          </div>
        </div>
      );
    }
    if (!turnoAbierto || errores.turno) {
      return (
        <div className="p-1">
          <p className="text-lg font-semibold text-slate-950">Primero abre tu turno de caja</p>
          <p className="mt-1 text-base text-slate-600">Lo que cobres entra a tu caja y se cuenta en el cierre, así que necesitas un turno abierto.</p>
          <div className="mt-6 flex flex-wrap justify-end gap-2">
            <Boton onClick={onClose}>Cancelar</Boton>
            <Link href="/caja" className={claseBoton('primario')}>Ir a abrir mi caja</Link>
          </div>
        </div>
      );
    }
    return (
      <form onSubmit={cobrar} noValidate className={cn('space-y-5 p-1', FORMULARIO)}>
        <div>
          <p className="break-words text-lg font-semibold text-slate-950">{deuda.cliente.nombre}</p>
          <p className="text-base text-slate-600">Venta {deuda.cuenta.comprobante}. Debe <strong className="tabular-nums text-slate-950">{formatoSoles(saldo)}</strong></p>
        </div>

        <div>
          <label className="block">
            <span className="font-medium text-slate-700">¿Cuánto te paga?</span>
            <InputMonto grande valor={monto} error={errores.monto} autoFocus={conMouse()} onFocus={(e) => e.target.select()}
              onCambio={(v) => { setMonto(v); setErrores((p) => ({ ...p, monto: undefined })); }} />
          </label>
          <TextoError>{errores.monto}</TextoError>
          <div className="mt-1 flex min-h-[44px] flex-wrap items-center justify-between gap-x-4">
            <p className={cn('text-[15px]', pasado ? 'text-red-700' : 'text-slate-600')} aria-live="polite">
              {valor ? (pasado ? `Es más de lo que debe (${formatoSoles(saldo)}).` : queda === 0 ? 'Paga todo lo que debe.' : `Le quedará por pagar ${formatoSoles(queda)}.`) : 'Puede pagar todo o una parte.'}
            </p>
            {valor !== saldo && (
              <button type="button" onClick={() => { setMonto(escribirMonto(saldo)); setErrores((p) => ({ ...p, monto: undefined })); }}
                className={cn('min-h-[44px] rounded px-1 text-[15px] font-semibold text-marca-700 hover:underline', foco)}>
                Paga todo
              </button>
            )}
          </div>
        </div>

        <div>
          <p className="text-[15px] font-medium text-slate-700">¿Cómo te paga?</p>
          <div className="mt-1 grid grid-cols-2 gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Forma de pago">
            {formas.map((f) => (
              <button key={f.id} type="button" role="radio" aria-checked={f.id === forma} onClick={() => { setForma(f.id); setErrores((p) => ({ ...p, forma: undefined })); }}
                className={cn('min-h-[48px] rounded-lg border px-2 text-[15px] font-semibold transition-colors duration-150', foco,
                  f.id === forma ? 'border-marca-600 bg-marca-50 text-marca-900' : 'border-slate-300 text-slate-700 hover:bg-slate-50')}>
                {f.descripcion}
              </button>
            ))}
          </div>
          <TextoError>{errores.forma}</TextoError>
        </div>

        {elegida && !elegida.efectivo && (
          <Campo label="Número de operación" error={errores.referencia} ayuda="Opcional. Sirve para ubicar el pago después.">
            <input type="text" maxLength={50} value={referencia} autoComplete="off" className={claseInput(errores.referencia)}
              onChange={(e) => { setReferencia(e.target.value); setErrores((p) => ({ ...p, referencia: undefined })); }} />
          </Campo>
        )}

        <AvisoError>{errores.general && `${errores.general}${errores.reintentar ? ' Puedes tocar Cobrar otra vez: no se cobrará dos veces.' : ''}`}</AvisoError>
        <div className="pie">
          <PieFormulario onCancelar={onClose} onGuardar={cobrar} guardando={guardando} textoGuardar={valor ? `Cobrar ${formatoSoles(valor)}` : 'Cobrar'} />
        </div>
      </form>
    );
  };

  return (
    <Modal isOpen={Boolean(deuda)} onClose={guardando ? () => {} : onClose} title={hecho ? 'Cobro registrado' : 'Cobrar deuda'}>
      {cuerpo()}
    </Modal>
  );
};

export default CobroDeuda;
