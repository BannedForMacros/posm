// Anular la venta completa: qué va a pasar, el motivo y, si hace falta, el PIN.
import React, { useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { AvisoError, Boton } from '@/Components/kit';
import { pedir } from '@/Pages/Caja/utils/caja';
import { formatoSoles } from '../utils/venta';
import { comprobante, datosVenta, enPalabras } from '../utils/ventas';
import Motivo from './Motivo';
import { AbrirCaja, Pie } from './Piezas';

const MOTIVOS = ['Producto equivocado', 'El cliente ya no lo quiso', 'Se cobró dos veces', 'Comprobante equivocado'];

const AnularVenta = ({ venta, estado, autorizar, onVolver, onHecho, onCambioAfuera }) => {
  const [motivo, setMotivo] = useState('');
  const [errores, setErrores] = useState({});
  const [enviando, setEnviando] = useState(false);
  const ocupado = useRef(false);

  const otros = estado.pagos.filter((p) => !p.efectivo && !p.credito && p.monto > 0);
  const credito = estado.credito?.monto > 0 ? estado.credito.monto : 0;
  const sinCaja = estado.exige_turno && !estado.tiene_turno;

  const enviar = async (e) => {
    e.preventDefault();
    if (ocupado.current || sinCaja) return;
    if (motivo.trim().length < 3) {
      setErrores({ motivo: 'Escribe por qué se anula.' });
      return;
    }
    ocupado.current = true;
    setEnviando(true);
    setErrores({});
    const r = await autorizar((pin) => pedir('/api/ventas/anular', { metodo: 'POST', cuerpo: { ...datosVenta(venta), motivo: motivo.trim(), pin } }));
    ocupado.current = false;
    setEnviando(false);
    if (r.ok) onHecho(r.data);
    else if (r.errores?.venta) onCambioAfuera(r.errores.venta);
    else if (r.errores) setErrores({ motivo: r.errores.motivo, general: r.errores.motivo ? '' : r.errores.turno || r.errores.caja || r.mensaje });
  };

  return (
    <form onSubmit={enviar} noValidate>
      <div className="space-y-5 p-5">
        <div>
          <p className="text-base text-slate-700">Vas a anular {comprobante(venta)} por <strong className="font-semibold text-slate-950">{formatoSoles(venta.TOTAL_VENTA)}</strong>. No se puede deshacer.</p>
          <ul className="mt-3 list-disc space-y-1.5 rounded-tarjeta bg-slate-50 py-3.5 pl-9 pr-4 text-slate-950 marker:text-slate-500">
            {estado.efectivo > 0 && <li>Entrega al cliente <strong>{formatoSoles(estado.efectivo)} en efectivo</strong>.{estado.exige_turno && ' El turno de esta venta ya cerró: se anota como retiro en tu caja.'}</li>}
            {otros.length > 0 && <li>Devuelve también <strong>{enPalabras(otros)}</strong>. Hazlo tú: el sistema no mueve ese dinero.</li>}
            {credito > 0 && <li>La deuda de {formatoSoles(credito)} queda sin efecto.</li>}
            <li>{estado.repone_stock ? 'Los productos vuelven al stock.' : 'El stock no cambia: esta venta no lo descontó en este sistema.'}</li>
          </ul>
        </div>
        {sinCaja && <AbrirCaja>El turno de esta venta ya cerró. Abre tu caja para devolver el efectivo.</AbrirCaja>}
        <Motivo valor={motivo} error={errores.motivo} sugeridos={MOTIVOS} ejemplo="Ej. Se registró un producto que no era"
          onCambio={(m) => { setMotivo(m); setErrores({}); }} />
        <AvisoError>{errores.general}</AvisoError>
      </div>
      <Pie>
        <Boton icono={ArrowLeft} className="grow sm:grow-0" onClick={onVolver} disabled={enviando}>Volver</Boton>
        <Boton type="submit" variante="peligro" cargando={enviando} disabled={sinCaja} className="grow sm:grow-0">{enviando ? 'Anulando…' : 'Anular la venta'}</Boton>
      </Pie>
    </form>
  );
};

export default AnularVenta;
