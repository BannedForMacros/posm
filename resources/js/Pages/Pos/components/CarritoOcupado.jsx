// Se va a retomar una venta guardada y hay otra en el carrito.
import React, { useState } from 'react';
import { LoaderCircle } from 'lucide-react';
import { formatoSoles } from '@/Pages/Ventas/utils/venta';
import { nombreGuardada } from '../utils/guardadas';
import Dialogo, { Boton } from './Dialogo';

/** @param onSeguir (conservar) => Promise<string|null> conservar: dejar primero en espera la venta actual */
const CarritoOcupado = ({ guardada, total, productos, onSeguir, onCerrar }) => {
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const seguir = async (conservar) => {
    setEnviando(true);
    setError('');
    const fallo = await onSeguir(conservar);
    if (fallo !== null) {
      setError(fallo);
      setEnviando(false);
    }
  };

  return (
    <Dialogo titulo="Hay una venta en curso" onCerrar={onCerrar} bloqueado={enviando} devolverFoco={false}>
      <div className="space-y-5 p-5">
        <p className="text-base text-slate-700">
          Tienes {productos} {productos === 1 ? 'producto' : 'productos'} por <strong className="tabular-nums text-slate-950">{formatoSoles(total)}</strong>.
          {' '}¿Qué hacemos con esa venta antes de abrir <strong className="text-slate-950">{nombreGuardada(guardada)}</strong>?
        </p>
        {error && <p role="alert" className="text-[15px] font-medium text-red-700">{error}</p>}
        <div className="grid gap-2">
          <Boton autoFocus onClick={() => seguir(true)} disabled={enviando} className="h-14 text-lg">
            {enviando && <LoaderCircle className="h-5 w-5 motion-safe:animate-spin" />} Ponerla en espera
          </Boton>
          <Boton variante="secundario" onClick={() => seguir(false)} disabled={enviando} className="text-red-700">Vaciarla</Boton>
        </div>
      </div>
    </Dialogo>
  );
};

export default CarritoOcupado;
