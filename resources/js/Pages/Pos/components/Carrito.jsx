// Venta en curso: comprobante, cliente, productos y total.
import React from 'react';
import { ChevronRight, CircleAlert, ShoppingCart, Trash2, UserRound } from 'lucide-react';
import { cn } from '@/lib/utils';
import { BOLETA, FACTURA, TICKET, formatoSoles } from '@/Pages/Ventas/utils/venta';
import { foco } from './Dialogo';
import LineaCarrito from './LineaCarrito';
import VentaRegistrada from './VentaRegistrada';

const ORDEN = [BOLETA, FACTURA, TICKET];

const Carrito = ({
  tipos, tipo, onTipo, cliente, avisoCliente, onCliente, lineas, erroresLinea, toque, total, venta, onCerrarVenta,
  onSumar, onRestar, onEditar, onVaciar, onCobrar, encabezado,
}) => (
  <div className="flex h-full min-h-0 flex-col bg-white">
    {encabezado}
    <div className="shrink-0 space-y-2 border-b border-slate-200 p-3">
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-200 p-1" role="radiogroup" aria-label="Comprobante">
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
              tipo === t.codigo ? 'bg-slate-950 text-white' : t.serie ? 'text-slate-700 hover:bg-white hover:text-slate-950' : 'text-slate-500 line-through'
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

    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
      {lineas.length > 0 ? (
        <ul aria-label="Productos de la venta">
          {lineas.map((l) => (
            <LineaCarrito
              key={l.articulo.codarticulo}
              linea={l}
              error={erroresLinea.get(l.articulo.codarticulo)}
              toque={toque?.cod === l.articulo.codarticulo ? toque.n : 0}
              onSumar={onSumar}
              onRestar={onRestar}
              onEditar={onEditar}
            />
          ))}
        </ul>
      ) : venta ? (
        <VentaRegistrada venta={venta} onCerrar={onCerrarVenta} className="min-h-full" />
      ) : (
        <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
          <ShoppingCart className="h-10 w-10 text-slate-400" strokeWidth={1.5} />
          <p className="text-base font-semibold text-slate-950">Venta vacía</p>
          <p className="max-w-60 text-[15px] text-slate-600">Toca un producto o pasa su código de barras por el lector.</p>
        </div>
      )}
    </div>

    <div className="shrink-0 space-y-2.5 border-t border-slate-300 p-3">
      <div className="flex min-h-11 items-center justify-between gap-2">
        <button
          type="button"
          onClick={onVaciar}
          disabled={!lineas.length}
          className={cn('-ml-1 inline-flex h-11 items-center gap-2 rounded-lg px-2.5 text-[15px] font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-950 disabled:invisible', foco)}
        >
          <Trash2 className="h-5 w-5" /> Vaciar
        </button>
        <p className="flex items-baseline gap-2.5" aria-live="polite">
          <span className="text-base font-semibold text-slate-700">Total</span>
          <span className="text-4xl font-extrabold tabular-nums tracking-tight text-slate-950">{formatoSoles(total)}</span>
        </p>
      </div>
      <button
        type="button"
        onClick={onCobrar}
        aria-disabled={!lineas.length}
        className={cn(
          'flex h-[4.25rem] w-full items-center justify-center gap-3 rounded-xl text-2xl font-bold tabular-nums transition-[background-color,transform] duration-150 ease-out',
          lineas.length ? 'bg-marca-600 text-white hover:bg-marca-700 active:scale-[0.99]' : 'cursor-not-allowed bg-slate-200 text-slate-600', foco
        )}
      >
        Cobrar{lineas.length > 0 && ` ${formatoSoles(total)}`}
        <kbd className="hidden rounded-md border border-current px-1.5 py-0.5 font-sans text-sm font-medium lg:inline">F9</kbd>
      </button>
    </div>
  </div>
);

export default Carrito;
