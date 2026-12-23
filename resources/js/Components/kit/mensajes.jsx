// Avisos breves y confirmaciones que se llaman desde cualquier función, sin estado en la página:
//   toast('Cliente guardado')            toast('No se pudo guardar', 'error')
//   if (await confirmar({ titulo: '¿Eliminar la familia?', texto: '…', confirmar: 'Eliminar' })) { … }
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Confirmar } from './Modal';
import { foco } from './base';

let serie = 0;
let oyentes = { toast: null, confirmar: null };

/** @param tono 'bien' | 'error' | 'alerta' | 'info' */
export const toast = (texto, tono = 'bien') => oyentes.toast?.({ id: ++serie, texto, tono });

/** Devuelve una promesa: true si la persona confirma. */
export const confirmar = (opciones) => new Promise((resolver) => {
  if (!oyentes.confirmar) return resolver(false);
  oyentes.confirmar({ ...opciones, resolver });
});

const TONOS = { bien: [CheckCircle2, 'text-emerald-400'], error: [AlertCircle, 'text-red-400'], alerta: [TriangleAlert, 'text-amber-400'], info: [Info, 'text-marca-300'] };

const Nota = ({ nota, onCerrar }) => {
  const quieto = useReducedMotion();
  const [Icono, color] = TONOS[nota.tono] ?? TONOS.info;
  useEffect(() => {
    const t = setTimeout(onCerrar, nota.tono === 'bien' ? 3200 : 6500);
    return () => clearTimeout(t);
  }, [nota.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <motion.li layout={!quieto} initial={quieto ? false : { opacity: 0, y: -12, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, transition: { duration: 0.12 } }} transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      role={nota.tono === 'error' ? 'alert' : 'status'} className="pointer-events-auto flex w-full items-start gap-3 rounded-xl bg-tinta-900 py-3 pl-4 pr-2 text-[15px] text-white shadow-flotante">
      <Icono className={cn('mt-0.5 h-5 w-5 shrink-0', color)} aria-hidden="true" />
      <span className="min-w-0 flex-1 whitespace-pre-line break-words py-px">{nota.texto}</span>
      <button type="button" onClick={onCerrar} aria-label="Cerrar aviso" className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white', foco)}><X className="h-4 w-4" aria-hidden="true" /></button>
    </motion.li>
  );
};

/** Se monta una sola vez, en app.jsx. */
export const Mensajes = () => {
  const [notas, setNotas] = useState([]);
  const [pregunta, setPregunta] = useState(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    oyentes = {
      toast: (n) => setNotas((l) => [...l.filter((x) => x.texto !== n.texto), n].slice(-3)),
      confirmar: (p) => { setPregunta(p); setVisible(true); },
    };
    return () => { oyentes = { toast: null, confirmar: null }; };
  }, []);
  const responder = (si) => { pregunta?.resolver(si); setVisible(false); };
  return (
    <>
      {pregunta && (
        <Confirmar abierto={visible} onCerrar={() => responder(false)} onConfirmar={() => responder(true)} titulo={pregunta.titulo}
          confirmar={pregunta.confirmar} cancelar={pregunta.cancelar} peligro={pregunta.peligro ?? true}>
          <p className="whitespace-pre-line">{pregunta.texto}</p>
        </Confirmar>
      )}
      {createPortal(
        <ul className="pointer-events-none fixed inset-x-4 top-[72px] z-[1000] flex flex-col gap-2 sm:left-auto sm:right-6 sm:w-96"><AnimatePresence>{notas.map((n) => <Nota key={n.id} nota={n} onCerrar={() => setNotas((l) => l.filter((x) => x.id !== n.id))} />)}</AnimatePresence></ul>,
        document.body,
      )}
    </>
  );
};
