// Permiso de un administrador, que digita su PIN en la caja. El PIN vive solo en este componente:
// no es un campo de contraseña para que el navegador no ofrezca guardarlo en la caja.
import React, { useEffect, useRef, useState } from 'react';
import { LoaderCircle, LockKeyhole } from 'lucide-react';
import { cn } from '@/lib/utils';
import Dialogo, { Boton } from './Dialogo';
import TecladoNumerico from './TecladoNumerico';

const MINIMO = 4;
const MAXIMO = 6;

/**
 * @param motivos qué se está autorizando
 * @param intento cambia con cada respuesta del servidor: borra el PIN digitado
 */
const PinDialogo = ({ motivos, error, intento, enviando, onPin, onCerrar }) => {
  const [pin, setPin] = useState('');
  const campo = useRef(null);
  const listo = pin.length >= MINIMO && !enviando;

  useEffect(() => {
    setPin('');
    campo.current?.focus();
  }, [intento]);

  const tecla = (t) => {
    if (enviando) return;
    if (t === 'borrar') setPin((p) => p.slice(0, -1));
    else setPin((p) => (p + t).slice(0, MAXIMO));
  };
  const enviar = () => { if (listo) onPin(pin); };

  return (
    <Dialogo titulo="Pide permiso a un administrador" onCerrar={onCerrar} bloqueado={enviando} ancho="sm:max-w-sm" onAbierto={() => campo.current?.focus()}>
      <div className="space-y-4 p-4">
        {motivos.length > 0 && (
          <ul className="space-y-1.5 text-base font-medium text-slate-950">
            {motivos.map((m) => (
              <li key={m} className="flex items-start gap-2.5"><LockKeyhole className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" /> <span className="min-w-0 break-words">{m}</span></li>
            ))}
          </ul>
        )}
        <div
          ref={campo}
          role="textbox"
          tabIndex={0}
          aria-label={`PIN del administrador, ${pin.length} dígitos escritos`}
          onKeyDown={(e) => {
            if (e.ctrlKey || e.metaKey || e.altKey) return;
            if (/^\d$/.test(e.key)) tecla(e.key);
            else if (e.key === 'Backspace') tecla('borrar');
            else if (e.key === 'Enter' && !e.repeat) enviar();
            else return;
            e.preventDefault();
          }}
          className="flex h-16 w-full items-center justify-center gap-3 rounded-xl border-2 border-slate-300 focus:border-marca-600 focus:outline-none"
        >
          {pin
            ? Array.from(pin, (_, i) => <span key={i} className="h-3.5 w-3.5 rounded-full bg-slate-950" />)
            : <span className="text-base text-slate-500">PIN del administrador</span>}
        </div>
        <p role="alert" className={cn('text-[15px] font-medium text-red-700', !error && 'hidden')}>{error}</p>
        <TecladoNumerico sinPunto onTecla={tecla} />
        <Boton onClick={enviar} disabled={!listo} className="h-14 w-full text-lg">
          {enviando ? <><LoaderCircle className="h-5 w-5 motion-safe:animate-spin" /> Comprobando…</> : 'Autorizar'}
        </Boton>
      </div>
    </Dialogo>
  );
};

export default PinDialogo;
