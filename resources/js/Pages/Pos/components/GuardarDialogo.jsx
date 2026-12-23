// Dejar la venta en espera o guardarla como cotización.
import React, { useRef, useState } from 'react';
import { LoaderCircle } from 'lucide-react';
import { formatoSoles } from '@/Pages/Ventas/utils/venta';
import { sumarDias } from '../utils/pos';
import { COTIZACION } from '../utils/guardadas';
import Dialogo, { Boton } from './Dialogo';
import ElegirFecha from './ElegirFecha';
import { sinRobarFoco } from './TecladoNumerico';

const VIGENCIA = 7;

/**
 * @param guardada  la que se retomó y se va a actualizar, o null si es nueva
 * @param onGuardar ({ nombre, vence }) => Promise<string|null> mensaje de error, o null si se guardó
 */
const GuardarDialogo = ({ tipo, guardada, nombreInicial, total, hoy, onGuardar, onCerrar }) => {
  const cotiza = tipo === COTIZACION;
  const [nombre, setNombre] = useState(guardada?.nombre || nombreInicial || '');
  const [vence, setVence] = useState(guardada?.vence >= hoy ? guardada.vence : sumarDias(hoy, VIGENCIA));
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const enCurso = useRef(false);

  const guardar = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (enCurso.current) return;
    if (cotiza && !(vence >= hoy)) {
      setError('Elige hasta qué día vale la cotización.');
      return;
    }
    enCurso.current = true;
    setEnviando(true);
    setError('');
    const fallo = await onGuardar({ nombre: nombre.trim() || null, vence: cotiza ? vence : null });
    enCurso.current = false;
    if (fallo !== null) {
      setError(fallo);
      setEnviando(false);
    }
  };

  const titulo = !cotiza ? 'Poner en espera' : guardada ? `Actualizar la cotización ${guardada.numero}` : 'Guardar como cotización';
  return (
    <Dialogo titulo={titulo} onCerrar={onCerrar} bloqueado={enviando} devolverFoco={false}>
      <form onSubmit={guardar} noValidate className="space-y-5 p-5">
        <p className="flex items-baseline justify-between gap-3">
          <span className="text-base font-semibold text-slate-700">Total</span>
          <span className="font-precio text-4xl font-extrabold tabular-nums tracking-tight text-slate-950">{formatoSoles(total)}</span>
        </p>
        <label className="block">
          <span className="text-base font-semibold text-slate-900">{cotiza ? 'Cliente' : 'Nombre para reconocerla'}</span>
          <input
            type="text"
            autoFocus
            autoComplete="off"
            maxLength={100}
            value={nombre}
            placeholder={cotiza ? 'A nombre de quién va' : 'Opcional'}
            onChange={(e) => setNombre(e.target.value)}
            onFocus={(e) => e.target.select()}
            className="mt-1 h-12 w-full rounded-xl border border-slate-300 px-3 text-base text-slate-950 placeholder:text-slate-500 focus:border-marca-600 focus:outline-none focus:ring-2 focus:ring-marca-600/30"
          />
        </label>
        {cotiza && (
          <>
            <ElegirFecha etiqueta="Válida hasta" hoy={hoy} dias={[3, 7, 15, 30]} valor={vence} deshabilitado={enviando} onCambio={(v) => { setVence(v); setError(''); }} />
            <p className="text-[15px] text-slate-600">Hasta ese día se respetan estos precios y descuentos.</p>
          </>
        )}
        {error && <p role="alert" className="text-[15px] font-medium text-red-700">{error}</p>}
        <Boton type="submit" disabled={enviando} onMouseDown={sinRobarFoco} className="h-14 w-full text-lg">
          {enviando ? <><LoaderCircle className="h-5 w-5 motion-safe:animate-spin" /> Guardando…</> : cotiza ? 'Guardar e imprimir' : 'Poner en espera'}
        </Boton>
      </form>
    </Dialogo>
  );
};

export default GuardarDialogo;
