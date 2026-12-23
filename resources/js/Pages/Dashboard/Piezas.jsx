// Piezas del inicio: foto de artículo y cifra que cuenta hasta su valor.
import React, { useEffect, useState } from 'react';
import { animate, useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { Ilustracion, ilustracionDe } from '@/Components/kit';

/** Foto del artículo o, si no tiene (o no carga), el dibujo más parecido. */
export const FotoArticulo = ({ nombre, familia, foto, className, dibujo = 'h-9 w-9' }) => {
  const [fallo, setFallo] = useState(false);
  return (
    <span className={cn('grid shrink-0 place-items-center overflow-hidden rounded-lg bg-slate-100', className)}>
      {foto && !fallo
        ? <img src={foto} alt="" loading="lazy" onError={() => setFallo(true)} className="h-full w-full object-contain mix-blend-multiply" />
        : <Ilustracion tipo={ilustracionDe(nombre, familia)} className={dibujo} />}
    </span>
  );
};

/** Sube hasta `valor` una sola vez al aparecer. */
export const Contador = ({ valor, formato }) => {
  const quieto = useReducedMotion();
  const [n, setN] = useState(quieto ? valor : 0);
  useEffect(() => {
    if (quieto) { setN(valor); return undefined; }
    const a = animate(0, valor, { duration: 0.6, ease: [0.22, 1, 0.36, 1], onUpdate: setN, onComplete: () => setN(valor) });
    return () => a.stop();
  }, [valor, quieto]);
  return <><span aria-hidden="true">{formato(n)}</span><span className="sr-only">{formato(valor)}</span></>;
};
