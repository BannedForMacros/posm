// Líneas editables de la compra. Enter pasa de cantidad a costo y, desde el costo, abre el siguiente artículo.
import React from 'react';
import { PackagePlus, Plus, Trash2 } from 'lucide-react';
import { Boton, BotonIcono, Esqueleto, Vacio, claseInput, foco } from '@/Components/kit';
import { cn } from '@/lib/utils';
import { codigoVisible } from '@/Pages/ArticuloManage/utils/articulo';
import { formatoSoles, limpiarCantidad, limpiarPrecio } from '@/Pages/Ventas/utils/venta';
import { subtotal } from '../utils';
import { FotoArticulo } from './Lista';

// En el celular: artículo arriba y los números debajo. Desde sm, una fila.
const REJILLA = 'grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(84px,auto)] items-center gap-x-3 gap-y-2 sm:grid-cols-[minmax(0,1fr)_88px_120px_104px_40px]';

const LineasCompra = ({ lineas, porCodigo, cargando, errores, registrar, onCambiar, onQuitar, onAgregar, onCambiarArticulo }) => {
  const enter = (e, siguiente) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    siguiente();
  };

  if (cargando) return <div className="space-y-3 rounded-tarjeta border border-slate-200 p-4" role="status" aria-label="Cargando artículos">{[0, 1, 2].map((i) => <Esqueleto key={i} className="h-12" />)}</div>;
  if (lineas.length === 0) {
    return (
      <div className={cn('rounded-tarjeta border border-dashed', errores.detalles ? 'border-red-400' : 'border-slate-300')}>
        <Vacio icono={PackagePlus} className="py-9" titulo="Agrega lo que compraste" detalle="Elige cada artículo y escribe la cantidad y el costo que figuran en el comprobante.">
          <Boton icono={Plus} onClick={onAgregar}>Agregar artículo</Boton>
        </Vacio>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-tarjeta border border-slate-200">
      <div className={cn(REJILLA, 'hidden min-h-[40px] bg-slate-50 px-4 text-sm font-semibold text-slate-600 sm:grid')} aria-hidden="true">
        <span>Artículo</span><span className="text-right">Cantidad</span><span className="text-right">Costo unitario</span><span className="text-right">Importe</span><span />
      </div>
      <ul className="divide-y divide-slate-200/80 sm:border-t sm:border-slate-200">
        {lineas.map((l, i) => {
          const art = porCodigo.get(String(l.cod_articulo));
          const nombre = art?.nombrearticulo || l.nombre_articulo || `Artículo ${l.cod_articulo}`;
          const mal = errores.lineas?.[i] ?? {};
          return (
            <li key={l.clave} className={cn(REJILLA, 'px-4 py-3 sm:py-2.5')}>
              <div className="col-span-2 flex min-w-0 items-center gap-3 sm:col-span-1">
                <FotoArticulo articulo={art} nombre={nombre} />
                <div className="min-w-0">
                  <p className="break-words font-medium leading-snug text-slate-950">{nombre}</p>
                  <p className="text-sm text-slate-600">
                    {art && <>Código {codigoVisible(art)} · </>}
                    <button type="button" onClick={() => onCambiarArticulo(i)} aria-label={`Cambiar ${nombre} por otro artículo`} className={cn('rounded font-medium text-marca-700 hover:underline', foco)}>Cambiar</button>
                  </p>
                </div>
              </div>
              <label className="min-w-0">
                <span className="text-sm text-slate-600 sm:sr-only">Cantidad</span>
                <input ref={registrar(`cantidad-${l.clave}`)} type="text" inputMode="decimal" autoComplete="off" value={l.cantidad} aria-invalid={Boolean(mal.cantidad)} aria-label={`Cantidad de ${nombre}`}
                  className={claseInput(mal.cantidad, 'mt-1 text-right tabular-nums sm:mt-0')} onFocus={(e) => e.target.select()}
                  onChange={(e) => onCambiar(i, 'cantidad', limpiarCantidad(e.target.value))} onKeyDown={(e) => enter(e, () => registrar.enfocar(`precio-${l.clave}`))} />
              </label>
              <label className="min-w-0">
                <span className="text-sm text-slate-600 sm:sr-only">Costo unitario</span>
                <input ref={registrar(`precio-${l.clave}`)} type="text" inputMode="decimal" autoComplete="off" placeholder="0.00" value={l.precio_unitario} aria-invalid={Boolean(mal.precio)} aria-label={`Costo unitario de ${nombre}`}
                  className={claseInput(mal.precio, 'mt-1 text-right tabular-nums sm:mt-0')} onFocus={(e) => e.target.select()}
                  onChange={(e) => onCambiar(i, 'precio_unitario', limpiarPrecio(e.target.value))} onKeyDown={(e) => enter(e, onAgregar)} />
              </label>
              <div className="self-end pb-2.5 text-right sm:self-auto sm:pb-0">
                <span className="block text-sm text-slate-600 sm:hidden">Importe</span>
                <span className="whitespace-nowrap font-semibold tabular-nums text-slate-950">{formatoSoles(subtotal(l))}</span>
              </div>
              <BotonIcono icono={Trash2} tono="peligro" etiqueta={`Quitar ${nombre}`} onClick={() => onQuitar(i)} className="col-start-3 row-start-1 -mr-2 justify-self-end sm:col-start-auto sm:row-start-auto" />
            </li>
          );
        })}
      </ul>
      <div className="border-t border-slate-200 bg-slate-50/70 px-3 py-2">
        <Boton variante="suave" icono={Plus} className="text-marca-700 hover:text-marca-800" onClick={onAgregar}>Agregar artículo</Boton>
      </div>
    </div>
  );
};

export default LineasCompra;
