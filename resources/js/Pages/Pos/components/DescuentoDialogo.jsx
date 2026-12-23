// Descuento a toda la venta.
import React, { useRef, useState } from 'react';
import { formatoSoles, limpiarPrecio } from '@/Pages/Ventas/utils/venta';
import { aplicarTecla } from '../utils/pos';
import { PORCENTAJE, pasaDelTope } from '../utils/precios';
import Dialogo, { Boton } from './Dialogo';
import EntradaDescuento, { PedirPin, descuentoDe, errorDescuento } from './EntradaDescuento';
import TecladoNumerico from './TecladoNumerico';

/**
 * @param calcular  (descuento) => cálculo de la venta con ese descuento
 * @param tope      % que se puede descontar sin PIN, o null si quien vende administra
 * @param onGuardar (descuento | null)
 */
const DescuentoDialogo = ({ descuento, calcular, tope, onGuardar, onCerrar }) => {
  const [entrada, setEntrada] = useState({ tipo: descuento?.tipo ?? PORCENTAJE, valor: descuento ? String(descuento.valor) : '' });
  const [reemplazar, setReemplazar] = useState(true);
  const [error, setError] = useState('');
  const campo = useRef(null);
  const calculo = calcular(descuentoDe(entrada));

  const cambiar = (nueva) => {
    setEntrada({ ...nueva, valor: limpiarPrecio(nueva.valor) });
    setReemplazar(false);
    setError('');
  };
  const guardar = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const fallo = errorDescuento(entrada, calculo.subtotal);
    if (fallo) setError(fallo);
    else onGuardar(descuentoDe(entrada));
  };

  return (
    <Dialogo titulo="Descuento a toda la venta" onCerrar={onCerrar} ancho="sm:max-w-sm">
      <form onSubmit={guardar} noValidate className="space-y-3.5 p-4">
        <EntradaDescuento entrada={entrada} activo campoRef={campo} autoFocus onCambio={cambiar}
          onFocus={(e) => { setReemplazar(true); e.target.select(); }} />
        <dl className="flex items-end justify-between gap-3 tabular-nums">
          <div>
            <dt className="text-[15px] text-slate-600">Antes</dt>
            <dd className="text-lg font-semibold text-slate-700">{formatoSoles(calculo.subtotal)}</dd>
          </div>
          {calculo.descuentoGlobal > 0 && (
            <div>
              <dt className="text-[15px] text-slate-600">Descuento</dt>
              <dd className="text-lg font-semibold text-green-700">−{formatoSoles(calculo.descuentoGlobal)}</dd>
            </div>
          )}
          <div className="text-right">
            <dt className="text-[15px] text-slate-600">Total</dt>
            <dd className="font-precio text-3xl font-extrabold text-slate-950">{formatoSoles(calculo.total)}</dd>
          </div>
        </dl>
        {error ? <p role="alert" className="text-[15px] font-medium text-red-700">{error}</p>
          : tope !== null && (calculo.descuentoGlobal > 0 && pasaDelTope(calculo, tope)
            ? <PedirPin>{tope > 0 ? `Pasa del ${tope} % permitido: ` : ''}al cobrar se pedirá el PIN de un administrador.</PedirPin>
            : tope > 0 && <p className="text-[15px] text-slate-600">Puedes descontar hasta {tope} % sin pedir permiso.</p>)}
        <TecladoNumerico className="[&>button]:h-12" onTecla={(t) => cambiar({ ...entrada, valor: aplicarTecla(entrada.valor, t, reemplazar) })} />
        <div className="flex gap-2">
          {descuento && <Boton variante="secundario" onClick={() => onGuardar(null)} className="text-red-700">Quitar</Boton>}
          <Boton type="submit" className="flex-1">Aplicar descuento</Boton>
        </div>
      </form>
    </Dialogo>
  );
};

export default DescuentoDialogo;
