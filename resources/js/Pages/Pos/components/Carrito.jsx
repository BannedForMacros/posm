// Venta en curso: comprobante, cliente, productos, descuentos y total.
import React, { useEffect, useRef } from 'react';
import { BadgePercent, ChevronRight, CircleAlert, Clock, FileText, Printer, ShoppingCart, Trash2, UserRound } from 'lucide-react';
import { cn } from '@/lib/utils';
import { BOLETA, FACTURA, TICKET, formatoSoles } from '@/Pages/Ventas/utils/venta';
import { formatoFecha } from '@/Pages/Ventas/utils/fecha';
import { COTIZACION, nombreGuardada } from '../utils/guardadas';
import { PORCENTAJE } from '../utils/precios';
import { foco } from './Dialogo';
import LineaCarrito from './LineaCarrito';
import MenuVenta from './MenuVenta';
import VentaRegistrada from './VentaRegistrada';

const ORDEN = [BOLETA, FACTURA, TICKET];
const accion =
  'inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-lg px-2.5 text-[15px] font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-950';

const Retomada = ({ guardada }) => (
  <p className={cn('flex min-h-9 items-center gap-2 px-4 text-[15px] font-medium', guardada.vencida ? 'bg-amber-50 text-amber-900' : 'bg-slate-100 text-slate-700')}>
    {guardada.tipo === COTIZACION ? <FileText className="h-4 w-4 shrink-0" /> : <Clock className="h-4 w-4 shrink-0" />}
    <span className="min-w-0 truncate">{nombreGuardada(guardada)}</span>
    {guardada.tipo === COTIZACION && (
      <span className="ml-auto shrink-0 tabular-nums">{guardada.vencida ? 'Venció' : 'Vence'} el {formatoFecha(guardada.vence)}</span>
    )}
  </p>
);

/** Va al final de la lista, como en un recibo; al aplicarlo se trae a la vista. */
const DescuentoGlobal = ({ descuento, soles, onEditar }) => {
  const ref = useRef(null);
  useEffect(() => { ref.current?.scrollIntoView({ block: 'nearest' }); }, [descuento]);
  return (
    <li ref={ref}>
      <button type="button" onClick={onEditar} aria-label={`Cambiar el descuento a toda la venta: ${formatoSoles(soles)}`}
        className="flex min-h-12 w-full items-center justify-between gap-3 px-3 text-left text-[15px] font-semibold tabular-nums text-green-700 transition-colors duration-150 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-marca-600">
        <span>Descuento a toda la venta{descuento?.tipo === PORCENTAJE && ` (${descuento.valor} %)`}</span>
        <span className="whitespace-nowrap text-base">−{formatoSoles(soles)}</span>
      </button>
    </li>
  );
};

const Carrito = ({
  tipos, tipo, onTipo, cliente, avisoCliente, onCliente, lineas, calculo, descuento, guardada, erroresLinea, toque, venta, onCerrarVenta,
  onSumar, onRestar, onEditar, onDescuento, onEspera, onCotizacion, onImprimir, onReimprimir, onVaciar, onCobrar, encabezado,
}) => (
  <div className="flex h-full min-h-0 flex-col bg-white">
    {encabezado}
    <div className="shrink-0 space-y-2 border-b border-slate-200 p-3">
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-200/80 p-1" role="radiogroup" aria-label="Comprobante">
        {ORDEN.map((cod) => tipos.find((t) => t.codigo === cod)).filter(Boolean).map((t) => (
          <button
            key={t.codigo}
            type="button"
            role="radio"
            aria-checked={tipo === t.codigo}
            aria-disabled={!t.serie}
            title={t.serie ? `Serie ${t.serie}` : `Esta caja no tiene serie de ${t.nombre.toLowerCase()}`}
            onClick={() => onTipo(t)}
            className={cn(
              'h-11 rounded-lg text-[15px] font-semibold transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-marca-600',
              tipo === t.codigo ? 'bg-white text-slate-950 shadow-[0_1px_3px_rgb(15_24_48/0.18)]' : t.serie ? 'text-slate-700 hover:text-slate-950' : 'text-slate-500 line-through'
            )}
          >
            {t.nombre}
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={onCliente}
        className={cn(
          'flex min-h-12 w-full items-center gap-2.5 rounded-xl border px-3 py-1.5 text-left transition-colors duration-150',
          avisoCliente ? 'border-amber-500 bg-amber-50 hover:bg-amber-100' : 'border-slate-300 hover:bg-slate-100', foco
        )}
      >
        {avisoCliente ? <CircleAlert className="h-5 w-5 shrink-0 text-amber-700" /> : <UserRound className="h-5 w-5 shrink-0 text-slate-600" />}
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block truncate text-[15px] font-semibold text-slate-950">{cliente.cliente_nombre || 'Clientes varios'}</span>
          {avisoCliente ? <span className="block text-sm text-amber-900">{avisoCliente}</span>
            : cliente.cliente_documento && <span className="block text-sm tabular-nums text-slate-600">{cliente.cliente_documento}</span>}
        </span>
        <kbd className="hidden font-sans text-sm text-slate-500 lg:inline">F4</kbd>
        <ChevronRight className="h-5 w-5 shrink-0 text-slate-500" />
      </button>
    </div>

    {guardada && <Retomada guardada={guardada} />}

    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
      {lineas.length > 0 ? (
        <ul aria-label="Productos de la venta">
          {lineas.map((l, i) => (
            <LineaCarrito
              key={l.articulo.codarticulo}
              linea={l}
              importe={calculo.lineas[i]}
              error={erroresLinea.get(l.articulo.codarticulo)}
              toque={toque?.cod === l.articulo.codarticulo ? toque.n : 0}
              onSumar={onSumar}
              onRestar={onRestar}
              onEditar={onEditar}
            />
          ))}
          {calculo.descuentoGlobal > 0 && <DescuentoGlobal descuento={descuento} soles={calculo.descuentoGlobal} onEditar={onDescuento} />}
        </ul>
      ) : venta ? (
        <VentaRegistrada venta={venta} onImprimir={onImprimir} onCerrar={onCerrarVenta} className="min-h-full" />
      ) : (
        <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
          <ShoppingCart className="h-10 w-10 text-slate-400" strokeWidth={1.5} />
          <p className="text-base font-semibold text-slate-950">Venta vacía</p>
          <p className="max-w-60 text-[15px] text-slate-600">Toca un producto o pasa su código de barras por el lector.</p>
        </div>
      )}
    </div>

    <div className="shrink-0 space-y-2 border-t border-slate-300 p-3 pt-1.5">
      <div className="-mx-1.5 flex items-center">
        <button type="button" onClick={onDescuento} className={cn(accion, !lineas.length && 'invisible', foco)}>
          <BadgePercent className="h-5 w-5" /> Descuento
          <kbd className="hidden font-sans text-sm font-normal text-slate-500 xl:inline">F6</kbd>
        </button>
        <button type="button" onClick={onEspera} className={cn(accion, !lineas.length && 'invisible', foco)}>
          <Clock className="h-5 w-5" /> Poner en espera
          <kbd className="hidden font-sans text-sm font-normal text-slate-500 xl:inline">F8</kbd>
        </button>
        {(lineas.length > 0 || onReimprimir) && (
          <MenuVenta
            className={cn(accion, 'ml-auto w-11 px-0')}
            opciones={[
              ...(lineas.length ? [{ texto: 'Guardar como cotización', Icono: FileText, alTocar: onCotizacion }] : []),
              ...(onReimprimir ? [{ texto: 'Reimprimir el último ticket', Icono: Printer, alTocar: onReimprimir }] : []),
              ...(lineas.length ? [{ texto: 'Vaciar la venta', Icono: Trash2, alTocar: onVaciar, peligro: true }] : []),
            ]}
          />
        )}
      </div>
      <div className="flex min-h-11 items-center justify-between gap-2" aria-live="polite">
        <p className="leading-tight">
          <span className="block text-base font-semibold text-slate-700">Total</span>
          {calculo.descuento > 0 && <span className="block text-[15px] font-medium tabular-nums text-green-700">Ahorra {formatoSoles(calculo.descuento)}</span>}
        </p>
        <p className="whitespace-nowrap font-precio text-[56px] font-extrabold leading-none tracking-tight text-slate-950"><span className="mr-1 text-2xl">S/</span>{formatoSoles(calculo.total).replace(/^S\/\s*/, '')}</p>
      </div>
      <button
        type="button"
        onClick={onCobrar}
        aria-disabled={!lineas.length}
        className={cn(
          'flex h-[4.25rem] w-full items-center justify-center gap-3 rounded-xl text-2xl font-bold tabular-nums transition-[background-color,transform] duration-150 ease-out',
          lineas.length ? 'bg-acento-500 text-tinta-950 hover:bg-acento-400 active:scale-[0.99]' : 'cursor-not-allowed bg-slate-200 text-slate-600', foco
        )}
      >
        Cobrar
        <kbd className="hidden rounded-md border border-current px-1.5 py-0.5 font-sans text-sm font-medium lg:inline">F9</kbd>
      </button>
    </div>
  </div>
);

export default Carrito;
