// Ingreso o retiro de efectivo que no es una venta. Las deudas se cobran en Cuentas por cobrar.
import React, { useEffect, useRef, useState } from 'react';
import { Link } from '@inertiajs/react';
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { Boton, Campo, Modal } from '@/Components/kit';
import { cn } from '@/lib/utils';
import { foco } from '@/Components/kit/base';
import { formatoSoles } from '@/Pages/Ventas/utils/venta';
import { conMouse, leerMonto, pedir } from '../utils/caja';
import { AvisoError, InputMonto, claseInput } from './comunes';

const TIPOS = {
  ingreso: { nombre: 'Ingreso', ayuda: 'Entra efectivo', icono: ArrowDownLeft, motivos: ['Sencillo para vuelto', 'Aporte del dueño'] },
  retiro: { nombre: 'Retiro', ayuda: 'Sale efectivo', icono: ArrowUpRight, motivos: ['Pago a proveedor', 'Depósito al banco', 'Entrega al dueño', 'Movilidad', 'Compra de útiles'] },
};

const MovimientoModal = ({ isOpen, onClose, onGuardado }) => {
  const [tipo, setTipo] = useState('retiro');
  const [monto, setMonto] = useState('');
  const [motivo, setMotivo] = useState('');
  const [errores, setErrores] = useState({});
  const [guardando, setGuardando] = useState(false);
  const enviando = useRef(false);

  useEffect(() => {
    if (!isOpen) return;
    setTipo('retiro');
    setMonto('');
    setMotivo('');
    setErrores({});
  }, [isOpen]);

  const valor = leerMonto(monto);
  const quitarError = (campo) => setErrores((e) => ({ ...e, [campo]: undefined, general: undefined }));

  const guardar = async (e) => {
    e?.preventDefault();
    if (enviando.current) return;
    const faltan = {};
    if (!valor) faltan.monto = 'Escribe un monto mayor que 0.';
    if (motivo.trim().length < 3) faltan.motivo = 'Escribe el motivo.';
    if (Object.keys(faltan).length) {
      setErrores(faltan);
      return;
    }
    enviando.current = true;
    setGuardando(true);
    const r = await pedir('/api/caja/movimientos', { metodo: 'POST', cuerpo: { tipo, monto: valor, motivo: motivo.trim() } });
    enviando.current = false;
    setGuardando(false);
    if (r.ok) {
      onGuardado(r.data.turno);
      return;
    }
    const { monto: eMonto, motivo: eMotivo } = r.errores;
    setErrores(eMonto || eMotivo ? { monto: eMonto, motivo: eMotivo } : { general: r.errores.turno || r.mensaje });
  };

  return (
    <Modal abierto={isOpen} onCerrar={onClose} bloqueado={guardando} titulo="Ingreso o retiro de efectivo" detalle="Solo dinero que no es de una venta." pie={(
      <>
        <Boton onClick={onClose} disabled={guardando}>Cancelar</Boton>
        <Boton type="submit" form="form-movimiento" variante="primario" cargando={guardando}>{`Registrar ${tipo}${valor ? ` de ${formatoSoles(valor)}` : ''}`}</Boton>
      </>
    )}>
      <form id="form-movimiento" onSubmit={guardar} noValidate className="space-y-5">
        <AvisoError>{errores.general}</AvisoError>

        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Tipo de movimiento">
          {Object.entries(TIPOS).map(([clave, t]) => {
            const activo = clave === tipo;
            return (
              <button
                key={clave}
                type="button"
                role="radio"
                aria-checked={activo}
                onClick={() => {
                  if (activo) return;
                  if (TIPOS[tipo].motivos.includes(motivo)) setMotivo('');
                  setTipo(clave);
                  setErrores({});
                }}
                className={cn(
                  'flex min-h-[64px] items-center gap-3 rounded-control border px-3 py-2 text-left transition-colors duration-150 sm:px-4', foco,
                  activo ? 'border-marca-600 bg-marca-50 ring-1 ring-inset ring-marca-600' : 'border-slate-300 hover:bg-slate-50',
                )}
              >
                <t.icono className={cn('h-5 w-5 shrink-0', activo ? 'text-marca-600' : 'text-slate-500')} aria-hidden="true" />
                <span>
                  <span className="block text-base font-semibold text-slate-950">{t.nombre}</span>
                  <span className="block text-sm text-slate-600">{t.ayuda}</span>
                </span>
              </button>
            );
          })}
        </div>

        <Campo etiqueta="Monto" error={errores.monto}>
          <InputMonto grande valor={monto} error={errores.monto} autoFocus={conMouse()} onCambio={(v) => { setMonto(v); quitarError('monto'); }} />
        </Campo>

        <div>
          <Campo etiqueta="Motivo" error={errores.motivo}>
            <input type="text" maxLength={200} value={motivo} aria-invalid={Boolean(errores.motivo)} className={claseInput(errores.motivo)}
              placeholder={tipo === 'retiro' ? 'Ej. Pago del recibo de agua' : 'Ej. Monedas para dar vuelto'}
              onChange={(e) => { setMotivo(e.target.value); quitarError('motivo'); }} />
          </Campo>
          {tipo === 'ingreso' && (
            <p className="mt-2 text-sm text-slate-600">¿Un cliente paga una deuda? Regístralo en <Link href="/cuentas-cobrar" className="font-semibold text-marca-700 underline">Cuentas por cobrar</Link> para que baje su saldo.</p>
          )}
          <div className="mt-2 flex flex-wrap gap-2">
            {TIPOS[tipo].motivos.map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={motivo === m}
                onClick={() => { setMotivo(m); quitarError('motivo'); }}
                className={cn(
                  'min-h-[40px] rounded-full border px-4 text-sm transition-colors duration-150', foco,
                  motivo === m ? 'border-marca-600 bg-marca-50 font-medium text-marca-900' : 'border-slate-300 text-slate-700 hover:bg-slate-50',
                )}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
      </form>
    </Modal>
  );
};

export default MovimientoModal;
