// Detalle de una venta: productos, pagos, lo que se anuló o devolvió, y sus acciones.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Ban, Copy, Printer, Undo2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { AvisoError, Boton } from '@/Pages/Caja/components/comunes';
import { fechaHora, pedir } from '@/Pages/Caja/utils/caja';
import Dialogo from '@/Pages/Pos/components/Dialogo';
import PinDialogo from '@/Pages/Pos/components/PinDialogo';
import usePermiso from '@/Pages/Pos/hooks/usePermiso';
import { emision, formatoFecha } from '../utils/fecha';
import { imprimirDevolucion, imprimirVenta } from '../utils/ticket';
import { formatoCantidad, formatoSoles } from '../utils/venta';
import { comprobante, rutaVenta } from '../utils/ventas';
import AnularVenta from './AnularVenta';
import DevolverVenta from './DevolverVenta';
import { EstadoVenta, TotalVenta } from './EstadoVenta';
import { Pie } from './Piezas';

const Dato = ({ nombre, children, className }) => (
  <div className={cn('min-w-0', className)}>
    <dt className="text-[15px] text-slate-600">{nombre}</dt>
    <dd className="break-words text-base font-medium text-slate-950">{children}</dd>
  </div>
);

const Fila = ({ nombre, valor, className }) => (
  <div className={cn('flex justify-between gap-4', className)}><dt className="min-w-0 break-words">{nombre}</dt><dd className="whitespace-nowrap tabular-nums">{valor}</dd></div>
);

const porQuien = (r) => [r.fecha && fechaHora(r.fecha), r.por, r.autorizado_por && r.autorizado_por !== r.por && `autorizó ${r.autorizado_por}`].filter(Boolean).join(', ');

const Productos = ({ lineas }) => (lineas.length === 0 ? <p className="text-base text-slate-600">Esta venta no tiene el detalle de sus productos.</p> : (
  <ul className="divide-y divide-slate-200 border-y border-slate-200">
    {lineas.map((l) => (
      <li key={l.item} className="flex justify-between gap-4 py-3">
        <div className="min-w-0">
          <p className="break-words text-base font-medium text-slate-950">{l.nombre}</p>
          <p className="text-[15px] tabular-nums text-slate-600">
            {formatoCantidad(l.cantidad)} × {formatoSoles(l.precio)}
            {l.precio_lista !== null && Math.abs(l.precio_lista - l.precio) >= 0.005 && ` (precio normal ${formatoSoles(l.precio_lista)})`}
          </p>
          {l.descuento > 0 && <p className="break-words text-[15px] text-green-800">{l.promocion ? `Promoción ${l.promocion}` : 'Descuento'}: −{formatoSoles(l.descuento)}</p>}
          {l.devuelto > 0 && <p className="text-[15px] font-medium text-amber-800">{l.devuelto >= l.cantidad ? 'Devuelto' : `Se devolvió ${formatoCantidad(l.devuelto)}`}</p>}
        </div>
        <span className="whitespace-nowrap text-base font-medium tabular-nums text-slate-950">{formatoSoles(l.importe)}</span>
      </li>
    ))}
  </ul>
));

const Detalle = ({ venta: v, estado, onImprimirDevolucion }) => {
  const descuento = estado.lineas.reduce((a, l) => a + l.descuento, 0);
  const vuelto = Number(v.VUEL_VENTA) || 0;
  const conVuelto = vuelto > 0 ? estado.pagos.findLastIndex((p) => p.efectivo) : -1; // se guarda sin el vuelto; se muestra lo recibido
  const documento = String(v.NUMERODOCUMENTOCLI ?? '').replace(/^-$/, '');
  return (
    <div className="space-y-5 p-4 sm:p-5">
      {estado.anulada && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-base text-red-900">
          <p className="font-semibold">Venta anulada{estado.anulada.motivo && `: ${estado.anulada.motivo}`}</p>
          <p className="text-[15px]">{porQuien(estado.anulada)}</p>
          {estado.anulada.efectivo_devuelto > 0 && <p className="text-[15px]">Se devolvió {formatoSoles(estado.anulada.efectivo_devuelto)} en efectivo.</p>}
        </div>
      )}
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
        <Dato nombre="Cliente" className="col-span-2">{v.RAZONSOCIALCLI || 'Clientes varios'}{documento && <span className="font-normal text-slate-600"> ({documento})</span>}</Dato>
        <Dato nombre="Fecha">{emision(v)}</Dato>
        <Dato nombre="Atendió">{v.CREA_USUARIO || 'Sin dato'}</Dato>
      </dl>

      <Productos lineas={estado.lineas} />

      <dl className="space-y-1.5 text-base text-slate-700">
        {descuento > 0 && <Fila nombre="Descuentos" valor={`−${formatoSoles(descuento)}`} className="text-green-800" />}
        {Number(v.TNETO_VENTA) > 0 && <Fila nombre="Op. gravada" valor={formatoSoles(v.TNETO_VENTA)} />}
        {Number(v.IMPU_VENTA) > 0 && <Fila nombre="IGV" valor={formatoSoles(v.IMPU_VENTA)} />}
        <Fila nombre="Total" valor={<TotalVenta venta={v} />} className="border-t border-slate-200 pt-2 text-xl font-bold text-slate-950" />
      </dl>

      <section className="text-base text-slate-700">
        <h3 className="font-semibold text-slate-950">Pago</h3>
        {estado.pagos.length === 0 && <p className="mt-1">{Number(v.TOTAL_VENTA) > 0 ? 'No quedó registrado cómo se pagó.' : 'Sin cobro.'}</p>}
        <dl className="mt-1 space-y-1.5">
          {estado.pagos.map((p, i) => <Fila key={i} nombre={`${p.forma}${p.referencia ? ` (${p.referencia})` : ''}`} valor={formatoSoles(p.monto + (i === conVuelto ? vuelto : 0))} />)}
          {vuelto > 0 && <Fila nombre="Vuelto" valor={`−${formatoSoles(vuelto)}`} />}
          {estado.credito && !estado.anulada && (
            <Fila nombre={estado.credito.saldo > 0 ? `Debe todavía, vence el ${formatoFecha(estado.credito.vence)}` : 'Crédito sin deuda pendiente'}
              valor={formatoSoles(estado.credito.saldo)} className={estado.credito.saldo > 0 ? 'font-medium text-amber-800' : ''} />
          )}
        </dl>
      </section>

      {estado.devoluciones.length > 0 && (
        <section>
          <h3 className="text-base font-semibold text-slate-950">Devoluciones</h3>
          <ul className="mt-1 divide-y divide-slate-200 border-y border-slate-200">
            {estado.devoluciones.map((d) => (
              <li key={d.id} className="py-3 text-[15px] text-slate-700">
                <div className="flex justify-between gap-4 text-base font-medium text-slate-950"><span className="min-w-0 break-words">Devolución {d.numero}: {d.motivo}</span><span className="whitespace-nowrap tabular-nums">−{formatoSoles(d.total)}</span></div>
                <p>{d.items.map((i) => `${formatoCantidad(i.cantidad)} × ${i.nombre}`).join(', ')}</p>
                <p>
                  {[d.aplicado_credito > 0 && `${formatoSoles(d.aplicado_credito)} menos de su deuda`, d.reembolso > 0 && `${formatoSoles(d.reembolso)} en ${d.forma_pago?.toLowerCase()}`].filter(Boolean).join(' y ')}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-x-4">
                  <p>{porQuien(d)}</p>
                  <Boton variante="suave" icono={Printer} className="-mr-2 px-3" onClick={() => onImprimirDevolucion(d.id)}>Imprimir devolución</Boton>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {!estado.anulada && estado.motivo_bloqueo && estado.devoluciones.length === 0 && <p className="text-[15px] text-slate-600">{estado.motivo_bloqueo}</p>}
    </div>
  );
};

/** @param onCambio la venta se anuló o tuvo una devolución: hay que recargar la lista */
const ViewModal = ({ venta, onClose, onCambio }) => {
  const [estado, setEstado] = useState(null);
  const [vista, setVista] = useState('detalle');
  const [error, setError] = useState('');
  const [hecho, setHecho] = useState(null); // { mensaje, avisos, devolucion? }
  const contenido = useRef(null);
  const { pedido, pedir: pedirPermiso } = usePermiso();
  // Al cambiar de vista, el botón que tenía el foco desaparece: sin esto, Escape deja de cerrar.
  useEffect(() => { contenido.current?.focus(); }, [vista, hecho]);

  const cargar = useCallback(async () => {
    const r = await pedir(`/api/ventas/${rutaVenta(venta)}/estado`);
    setError(r.ok ? '' : r.mensaje);
    if (r.ok) setEstado(r.data);
  }, [venta]);
  useEffect(() => { cargar(); }, [cargar]);

  const autorizar = (enviar) => pedirPermiso(async (pin) => {
    const r = await enviar(pin);
    return { ...r, motivos: r.data?.errors?.autorizacion ?? [] };
  });
  const alFallar = () => setError('No se pudo preparar la impresión. Revisa tu conexión e inténtalo otra vez.');
  const volver = () => { setVista('detalle'); setError(''); };

  const terminar = async (resultado) => {
    setHecho(resultado);
    volver();
    onCambio();
    await cargar();
  };
  const cambioAfuera = async (mensaje) => {
    onCambio();
    await cargar();
    setVista('detalle');
    setError(mensaje);
  };

  const anulada = Boolean(estado?.anulada);
  const vigente = { ...venta, ESTA_VENTA: anulada ? 0 : venta.ESTA_VENTA };
  const titulo = { detalle: comprobante(venta), anular: `Anular ${comprobante(venta)}`, devolver: `Devolver de ${comprobante(venta)}` }[vista];
  const props = { venta, estado, autorizar, onVolver: volver, onHecho: (d) => terminar({ mensaje: d.message, avisos: d.avisos, devolucion: d.devolucion }), onCambioAfuera: cambioAfuera };

  return (
    <>
      <Dialogo titulo={titulo} onCerrar={onClose} bloqueado={Boolean(pedido)} ancho="sm:max-w-2xl">
        <div ref={contenido} tabIndex={-1} className="focus:outline-none">
          {(error || hecho) && vista === 'detalle' && (
            <div className="space-y-3 px-4 pt-4 sm:px-5">
              <AvisoError onReintentar={estado ? undefined : cargar}>{error}</AvisoError>
              {hecho && (
                <div role="status" className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-base text-green-900">
                  <p className="font-semibold">{hecho.mensaje}</p>
                  {hecho.avisos.map((a) => <p key={a} className="text-[15px]">{a}</p>)}
                  <Boton icono={Printer} className="mt-2" onClick={() => (hecho.devolucion ? imprimirDevolucion(hecho.devolucion.id, { alFallar }) : imprimirVenta(venta, { alFallar }))}>
                    {hecho.devolucion ? 'Imprimir para el cliente' : 'Imprimir anulada'}
                  </Boton>
                </div>
              )}
            </div>
          )}
          {!estado ? !error && (
            <div className="space-y-4 p-5 motion-safe:animate-pulse" role="status" aria-label="Cargando la venta">
              <div className="h-12 rounded-lg bg-slate-100" /><div className="h-32 rounded-lg bg-slate-100" /><div className="h-20 rounded-lg bg-slate-100" />
            </div>
          ) : vista === 'anular' ? <AnularVenta {...props} /> : vista === 'devolver' ? <DevolverVenta {...props} /> : (
            <>
              {(anulada || estado.devoluciones.length > 0) && !hecho && <EstadoVenta venta={{ ...vigente, devuelto: estado.devoluciones.length || undefined }} className="ml-4 mt-4 sm:ml-5" />}
              <Detalle venta={vigente} estado={estado} onImprimirDevolucion={(id) => imprimirDevolucion(id, { alFallar })} />
              <Pie className="grid grid-cols-2 sm:flex">
                {estado.puede_anular && <Boton icono={Ban} className="border-red-300 text-red-700 hover:bg-red-50 sm:mr-auto" onClick={() => { setHecho(null); setVista('anular'); }}>Anular</Boton>}
                {estado.puede_devolver && <Boton icono={Undo2} onClick={() => { setHecho(null); setVista('devolver'); }}>Devolver</Boton>}
                <Boton icono={Copy} title="Sale marcada como reimpresión" onClick={() => imprimirVenta(venta, { copia: true, alFallar })}>Reimprimir</Boton>
                <Boton variante="primario" icono={Printer} className={cn(estado.puede_anular === estado.puede_devolver ? '' : 'col-span-2')} onClick={() => imprimirVenta(venta, { alFallar })}>Imprimir</Boton>
              </Pie>
            </>
          )}
        </div>
      </Dialogo>
      {pedido && <PinDialogo {...pedido} />}
    </>
  );
};

export default ViewModal;
