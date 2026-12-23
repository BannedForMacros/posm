// Producto como etiqueta de góndola: nombre arriba, franja de precio abajo. La franja se pone
// azul cuando el producto ya está en la venta. Sin foto se usa la ilustración más parecida.
import React, { memo, useState } from 'react';
import { cn } from '@/lib/utils';
import { Ilustracion, ilustracionDe } from '@/Components/kit/ilustraciones';
import { formatoCantidad, formatoSoles } from '@/Pages/Ventas/utils/venta';
import { siglaUnidad, tienePrecio } from '../utils/pos';
import { sinRobarFoco } from './TecladoNumerico';

const POCO_STOCK = 5;

const ProductoTile = ({ articulo: a, enCarrito, bloqueado, sinControl, onAgregar }) => {
  const [fotoRota, setFotoRota] = useState(null);
  const conFoto = a.foto && fotoRota !== a.foto;
  const sigla = siglaUnidad(a);
  const elegido = enCarrito > 0;
  // Quien vende sin controlar stock no necesita verlo en negativo ni avisos de que queda poco.
  const quedan = a.stock === null || (sinControl && a.stock - enCarrito <= 0) ? null : a.stock - enCarrito;

  return (
    <button
      type="button"
      aria-disabled={bloqueado}
      onMouseDown={sinRobarFoco}
      onClick={() => onAgregar(a)}
      className={cn(
        'group relative flex select-none touch-manipulation flex-col overflow-hidden rounded-xl border bg-white text-left transition-[transform,border-color,box-shadow] duration-150 ease-out focus:outline-none focus-visible:ring-2 focus-visible:ring-marca-600 focus-visible:ring-offset-2',
        bloqueado ? 'cursor-not-allowed border-slate-200' : 'border-slate-200 shadow-[0_1px_2px_rgb(15_24_48/0.06)] hover:border-marca-500 hover:shadow-[0_10px_22px_-14px_rgb(15_24_48/0.45)] active:scale-[0.97]',
        elegido && 'border-marca-600'
      )}
    >
      {conFoto ? (
        <img
          src={a.foto}
          alt=""
          loading="lazy"
          draggable={false}
          onError={() => setFotoRota(a.foto)}
          className={cn('h-[92px] w-full bg-white object-contain p-1.5', bloqueado && 'opacity-40 grayscale')}
        />
      ) : (
        <span className="flex h-[92px] w-full items-center justify-center bg-slate-100/90">
          <Ilustracion tipo={ilustracionDe(a.nombre, a.familia)} className={cn('h-16 w-16 transition-transform duration-200 ease-salida', bloqueado ? 'opacity-35 grayscale' : 'group-hover:-translate-y-0.5')} />
        </span>
      )}
      <span className="flex flex-1 flex-col px-2.5 pb-2.5 pt-2">
        <span title={a.nombre} className={cn('line-clamp-2 min-h-[2.4rem] break-words text-[15px] font-medium leading-[1.2rem]', bloqueado ? 'text-slate-600' : 'text-slate-900')}>{a.nombre}</span>
        <span className="mt-1.5 flex items-end justify-between gap-1.5">
          <span className={cn('whitespace-nowrap font-precio text-[26px] font-extrabold leading-none tracking-tight transition-colors duration-150', elegido ? 'text-marca-700' : bloqueado ? 'text-slate-500' : 'text-slate-950')}>
            {tienePrecio(a.precio) ? <><span className="mr-0.5 text-[15px] font-bold">S/</span>{formatoSoles(a.precio).replace(/^S\/\s*/, '')}</> : <span className="font-sans text-[15px] font-semibold">Pide precio</span>}
            {tienePrecio(a.precio) && sigla && <span className="ml-1 font-sans text-sm font-medium tracking-normal text-slate-600">/ {sigla}</span>}
          </span>
          {quedan !== null && (
            <span className={cn('min-w-0 truncate text-[13px] tabular-nums leading-tight', quedan <= 0 ? 'font-medium text-red-700' : !sinControl && quedan <= POCO_STOCK ? 'font-semibold text-amber-800' : 'text-slate-600')}>
              {quedan <= 0 ? (elegido ? 'No queda más' : 'Sin stock')
                : quedan <= POCO_STOCK && !sinControl ? `Quedan ${formatoCantidad(quedan)}`
                  : `Hay ${formatoCantidad(quedan)}`}
            </span>
          )}
        </span>
      </span>
      {elegido && (
        <span className="absolute right-2 top-2 flex h-8 min-w-8 items-center justify-center rounded-full bg-marca-600 px-2 text-[15px] font-bold tabular-nums text-white shadow-[0_2px_6px_rgb(22_82_168/0.4)]">
          <span className="sr-only">En la venta: </span>{formatoCantidad(enCarrito)}
        </span>
      )}
    </button>
  );
};

export default memo(ProductoTile);
