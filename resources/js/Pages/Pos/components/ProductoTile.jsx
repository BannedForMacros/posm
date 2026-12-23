// Producto como etiqueta de góndola: nombre arriba, franja de precio abajo. La franja se pone
// azul cuando el producto ya está en la venta.
import React, { memo, useState } from 'react';
import { cn } from '@/lib/utils';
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
        'group relative flex min-h-[8.5rem] select-none touch-manipulation flex-col overflow-hidden rounded-xl border bg-white text-left transition-[transform,border-color,box-shadow] duration-150 ease-out focus:outline-none focus-visible:ring-2 focus-visible:ring-marca-600 focus-visible:ring-offset-2',
        bloqueado ? 'cursor-not-allowed border-slate-200 bg-slate-50' : 'border-slate-300 hover:border-marca-600 hover:shadow-md active:scale-[0.97]',
        elegido && 'border-marca-600'
      )}
    >
      {conFoto && (
        <img
          src={a.foto}
          alt=""
          loading="lazy"
          draggable={false}
          onError={() => setFotoRota(a.foto)}
          className={cn('aspect-[4/3] w-full bg-white object-contain p-1', bloqueado && 'opacity-40 grayscale')}
        />
      )}
      <span className={cn('flex flex-1 flex-col px-3 pb-2', conFoto ? 'pt-1' : 'pt-3', elegido && !conFoto && 'pr-12')}>
        <span className={cn('break-words text-[15px] font-semibold leading-snug', conFoto ? 'line-clamp-2' : 'line-clamp-3', bloqueado ? 'text-slate-500' : 'text-slate-950')}>
          {a.nombre}
        </span>
        {quedan !== null && (
          <span className={cn('mt-auto pt-1 text-sm tabular-nums', !bloqueado && !sinControl && quedan > 0 && quedan <= POCO_STOCK ? 'font-semibold text-amber-700' : 'text-slate-500')}>
            {quedan <= 0 ? (elegido ? 'No queda más' : 'Sin stock')
              : quedan <= POCO_STOCK && !sinControl ? `Quedan ${formatoCantidad(quedan)}${sigla && ` ${sigla}`}`
                : `Stock ${formatoCantidad(quedan)}${sigla && ` ${sigla}`}`}
          </span>
        )}
      </span>
      <span className={cn(
        'flex min-h-10 items-center px-3 text-lg font-bold tabular-nums transition-colors duration-150',
        elegido ? 'bg-marca-600 text-white' : bloqueado ? 'bg-slate-100 text-slate-500' : 'bg-slate-200/80 text-slate-950'
      )}>
        {tienePrecio(a.precio) ? formatoSoles(a.precio) : <span className="text-[15px] font-semibold">Pide precio</span>}
        {tienePrecio(a.precio) && sigla && <span className="ml-1 text-sm font-medium">/ {sigla}</span>}
      </span>
      {elegido && (
        <span className="absolute right-2 top-2 flex h-8 min-w-8 items-center justify-center rounded-full bg-marca-600 px-2 text-[15px] font-bold tabular-nums text-white">
          <span className="sr-only">En la venta: </span>{formatoCantidad(enCarrito)}
        </span>
      )}
    </button>
  );
};

export default memo(ProductoTile);
