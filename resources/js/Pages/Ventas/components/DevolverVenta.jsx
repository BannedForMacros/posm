// Devolver parte o todo: cuánto de cada producto, cómo se devuelve el dinero y el motivo.
import React, { useRef, useState } from 'react';
import { ArrowLeft, Minus, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { AvisoError, Boton, TextoError } from '@/Pages/Caja/components/comunes';
import { pedir, redondear } from '@/Pages/Caja/utils/caja';
import { foco } from '@/Pages/Pos/components/Dialogo';
import { nuevaClave } from '@/Pages/Pos/utils/pos';
import { formatoCantidad, formatoSoles, limpiarCantidad } from '../utils/venta';
import { datosVenta, montoLinea, porDevolver } from '../utils/ventas';
import Motivo from './Motivo';
import { AbrirCaja, Pie } from './Piezas';

const MOTIVOS = ['Producto fallado', 'No era lo que quería', 'Talla o medida equivocada', 'Se cobró de más'];

const claseStep = cn('flex h-11 w-11 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-800 transition-colors duration-150 hover:bg-slate-50 disabled:opacity-40', foco);

const Linea = ({ linea, texto, error, onCambio }) => {
  const queda = porDevolver(linea);
  const n = Number(texto) || 0;
  const poner = (v) => onCambio(v > 0 ? String(Number(Math.min(queda, v).toFixed(4))) : '');
  const id = `devolver-${linea.item}`;
  return (
    <li className="py-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="min-w-0 basis-full sm:flex-1 sm:basis-0">
          <label htmlFor={id} className="block break-words text-base font-medium text-slate-950">{linea.nombre}</label>
          <p className="text-[15px] text-slate-600">
            {queda > 0 ? `Puedes devolver ${formatoCantidad(queda)}` : 'Ya se devolvió'}{linea.devuelto > 0 && queda > 0 && ` (ya se devolvió ${formatoCantidad(linea.devuelto)})`}
          </p>
        </div>
        {queda > 0 && (
          <div className="flex w-full items-center justify-between gap-3 sm:w-auto">
            <div className="flex items-center gap-1.5">
              <button type="button" className={claseStep} disabled={n <= 0} onClick={() => poner(n - 1)} aria-label={`Quitar uno de ${linea.nombre}`}><Minus className="h-5 w-5" aria-hidden="true" /></button>
              <input id={id} type="text" inputMode="decimal" autoComplete="off" value={texto} placeholder="0" aria-invalid={Boolean(error)}
                onChange={(e) => onCambio(limpiarCantidad(e.target.value))}
                className={cn('h-11 w-16 rounded-lg border px-1 text-center text-base font-semibold tabular-nums text-slate-950 focus:outline-none focus:ring-2',
                  error ? 'border-red-500 focus:border-red-500 focus:ring-red-500/30' : 'border-slate-300 focus:border-marca-500 focus:ring-marca-500/40')} />
              <button type="button" className={claseStep} disabled={n >= queda} onClick={() => poner(n + 1)} aria-label={`Agregar uno de ${linea.nombre}`}><Plus className="h-5 w-5" aria-hidden="true" /></button>
            </div>
            <span className={cn('min-w-[88px] whitespace-nowrap text-right text-base tabular-nums', n > 0 ? 'font-semibold text-slate-950' : 'text-slate-500')}>
              {formatoSoles(n > queda ? 0 : montoLinea(linea, n))}
            </span>
          </div>
        )}
      </div>
      <TextoError>{error}</TextoError>
    </li>
  );
};

/** La forma con la que más se pagó es la propuesta para devolver. */
const formaPropuesta = ({ pagos, formas_pago: formas }) => {
  const [mayor] = pagos.filter((p) => formas.some((f) => f.id === p.forma_pago_id)).sort((a, b) => b.monto - a.monto);
  return mayor?.forma_pago_id ?? formas.find((f) => f.efectivo)?.id ?? null;
};

const DevolverVenta = ({ venta, estado, autorizar, onVolver, onHecho, onCambioAfuera }) => {
  const [cantidades, setCantidades] = useState({});
  const [forma, setForma] = useState(() => formaPropuesta(estado));
  const [motivo, setMotivo] = useState('');
  const [errores, setErrores] = useState({});
  const [enviando, setEnviando] = useState(false);
  const ocupado = useRef(false);
  const clave = useRef(nuevaClave());

  const { lineas } = estado;
  const items = lineas.map((l) => ({ item: l.item, cantidad: Number(cantidades[l.item]) || 0 })).filter((i) => i.cantidad > 0);
  const total = redondear(lineas.reduce((a, l) => a + montoLinea(l, Math.min(porDevolver(l), Number(cantidades[l.item]) || 0)), 0));
  const saldo = estado.credito?.estado === 'pendiente' ? estado.credito.saldo : 0;
  const deDeuda = Math.min(total, saldo);
  const reembolso = redondear(total - deDeuda);
  const elegida = estado.formas_pago.find((f) => f.id === forma);
  const sinCaja = reembolso > 0 && !estado.tiene_turno;
  const quitarError = (campo) => setErrores((e) => ({ ...e, [campo]: undefined, general: undefined }));

  const enviar = async (e) => {
    e.preventDefault();
    if (ocupado.current || sinCaja) return;
    const faltan = {};
    lineas.forEach((l) => { if ((Number(cantidades[l.item]) || 0) > porDevolver(l)) faltan[l.item] = `Solo puedes devolver ${formatoCantidad(porDevolver(l))}.`; });
    if (items.length === 0) faltan.items = 'Indica cuánto se devuelve de algún producto.';
    if (reembolso > 0 && !elegida) faltan.forma = 'Elige cómo devuelves el dinero.';
    if (motivo.trim().length < 3) faltan.motivo = 'Escribe por qué se devuelve.';
    setErrores(faltan);
    if (Object.keys(faltan).length) return;

    ocupado.current = true;
    setEnviando(true);
    const r = await autorizar((pin) => pedir('/api/ventas/devolver', {
      metodo: 'POST',
      cuerpo: { ...datosVenta(venta), motivo: motivo.trim(), forma_pago_id: reembolso > 0 ? forma : null, items, clave: clave.current, pin },
    }));
    ocupado.current = false;
    setEnviando(false);
    if (r.ok) onHecho(r.data);
    else if (r.errores?.venta || r.errores?.clave) onCambioAfuera(r.errores.venta || r.errores.clave);
    else if (r.errores) {
      const deServidor = { motivo: r.errores.motivo, forma: r.errores.forma_pago_id };
      items.forEach((it, i) => { deServidor[it.item] = r.errores[`items.${i}.cantidad`] || r.errores[`items.${i}.item`]; });
      const hay = Object.values(deServidor).some(Boolean);
      setErrores({ ...deServidor, general: hay ? '' : r.errores.turno || r.errores.caja || r.mensaje });
    }
  };

  return (
    <form onSubmit={enviar} noValidate>
      <div className="space-y-5 p-4 sm:p-5">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-slate-950">¿Qué devuelve el cliente?</h3>
            <Boton variante="suave" className="px-3 text-marca-700 hover:text-marca-800" onClick={() => {
              setCantidades(Object.fromEntries(lineas.map((l) => [l.item, porDevolver(l) > 0 ? String(porDevolver(l)) : ''])));
              setErrores({});
            }}>Devolver todo</Boton>
          </div>
          <ul className="divide-y divide-slate-200 border-y border-slate-200">
            {lineas.map((l) => (
              <Linea key={l.item} linea={l} texto={cantidades[l.item] ?? ''} error={errores[l.item]}
                onCambio={(v) => { setCantidades((c) => ({ ...c, [l.item]: v })); quitarError(l.item); quitarError('items'); }} />
            ))}
          </ul>
          <TextoError>{errores.items}</TextoError>
        </div>

        <dl className="space-y-1.5 text-base">
          {deDeuda > 0 && <div className="flex justify-between gap-3 text-slate-700"><dt>Se descuenta de su deuda</dt><dd className="tabular-nums">{formatoSoles(deDeuda)}</dd></div>}
          <div className="flex items-baseline justify-between gap-3 font-semibold text-slate-950">
            <dt>{deDeuda > 0 ? 'Dinero que devuelves' : 'Total a devolver'}</dt>
            <dd className="text-2xl font-bold tabular-nums">{formatoSoles(reembolso)}</dd>
          </div>
        </dl>

        {reembolso > 0 && (
          <fieldset>
            <legend className="text-[15px] font-medium text-slate-800">¿Cómo devuelves el dinero?</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {estado.formas_pago.map((f) => (
                <label key={f.id} className={cn('inline-flex min-h-[44px] cursor-pointer items-center rounded-lg border px-4 text-[15px] transition-colors duration-150 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-marca-600 has-[:focus-visible]:ring-offset-2',
                  forma === f.id ? 'border-marca-600 bg-marca-50 font-semibold text-marca-900' : 'border-slate-300 text-slate-700 hover:bg-slate-50')}>
                  <input type="radio" name="forma" className="sr-only" checked={forma === f.id} onChange={() => { setForma(f.id); quitarError('forma'); }} />
                  {f.descripcion}
                </label>
              ))}
            </div>
            <TextoError>{errores.forma}</TextoError>
            {elegida && <p className="mt-2 text-[15px] text-slate-600">{elegida.efectivo ? 'Se anota como retiro en tu caja.' : `Haz tú la devolución por ${elegida.descripcion}: el sistema no mueve ese dinero.`}</p>}
          </fieldset>
        )}
        {sinCaja && <AbrirCaja>Para devolver dinero necesitas tu caja abierta.</AbrirCaja>}

        <Motivo valor={motivo} error={errores.motivo} sugeridos={MOTIVOS} ejemplo="Ej. La cremallera vino rota" onCambio={(m) => { setMotivo(m); quitarError('motivo'); }} />
        <AvisoError>{errores.general}</AvisoError>
      </div>
      <Pie>
        <Boton icono={ArrowLeft} className="grow sm:grow-0" onClick={onVolver} disabled={enviando}>Volver</Boton>
        <Boton type="submit" variante="primario" className="grow sm:grow-0" disabled={enviando || sinCaja}>{enviando ? 'Registrando…' : `Registrar devolución${total > 0 ? ` de ${formatoSoles(total)}` : ''}`}</Boton>
      </Pie>
    </form>
  );
};

export default DevolverVenta;
