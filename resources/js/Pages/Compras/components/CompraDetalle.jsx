// La compra tal como quedó registrada, con la forma del comprobante.
import React, { useCallback, useEffect, useState } from 'react';
import { PackageSearch, Pencil } from 'lucide-react';
import { AvisoError, Boton, Esqueleto, Modal, Vacio } from '@/Components/kit';
import { cn } from '@/lib/utils';
import { codigoVisible } from '@/Pages/ArticuloManage/utils/articulo';
import { pedir } from '@/Pages/Caja/utils/caja';
import { formatoCantidad, formatoSoles } from '@/Pages/Ventas/utils/venta';
import { useCatalogo } from '../hooks/useCompras';
import { comprobante, subtotal, totales } from '../utils';
import { FotoArticulo, fechaCorta, plural } from './Lista';

const REJILLA = 'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 sm:grid-cols-[minmax(0,1fr)_90px_110px_110px]';

const Dato = ({ nombre, children }) => <div className="min-w-0"><dt className="text-sm text-slate-600">{nombre}</dt><dd className="mt-0.5 break-words font-medium text-slate-950">{children}</dd></div>;

const CompraDetalle = ({ compra, abierto, onCerrar, onEditar }) => {
  const [lineas, setLineas] = useState(null);
  const [error, setError] = useState('');
  const { porCodigo } = useCatalogo(abierto);

  const traer = useCallback(async () => {
    if (!compra) return;
    setError('');
    setLineas(null);
    const r = await pedir(`/api/detalle-facturacion?facturacion_id=${compra.id}`);
    if (r.ok) setLineas(r.data);
    else setError(r.mensaje);
  }, [compra]);
  useEffect(() => { if (abierto) traer(); }, [abierto, traer]);

  if (!compra) return null;
  const suma = totales(lineas ?? []);

  return (
    <Modal abierto={abierto} onCerrar={onCerrar} ancho="lg" titulo={`Compra ${comprobante(compra)}`} pie={(
      <>
        <Boton onClick={onCerrar}>Cerrar</Boton>
        <Boton variante="primario" icono={Pencil} onClick={onEditar}>Editar compra</Boton>
      </>
    )}>
      <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_250px]">
        <dl className="grid grid-cols-2 content-start gap-x-5 gap-y-4">
          <div className="col-span-2">
            <Dato nombre="Proveedor"><span className="text-lg font-semibold">{compra.nombre_proveedor}</span><span className="block text-sm font-normal text-slate-600">RUC {compra.ruc_proveedor}</span></Dato>
          </div>
          <Dato nombre="Fecha">{fechaCorta(compra.fecha)}</Dato>
          <Dato nombre="Ingresó a">{compra.almacen_nombre ?? 'No quedó registrado'}{compra.sucursal_nombre && <span className="block text-sm font-normal text-slate-600">{compra.sucursal_nombre}</span>}</Dato>
        </dl>
        <div className="grid place-content-center rounded-tarjeta border-2 border-slate-300 px-4 py-5 text-center">
          <p className="text-sm text-slate-600">{compra.tipo_documento_descripcion ?? 'Comprobante'}</p>
          <p className="mt-1 break-words text-2xl font-bold tracking-tight text-slate-950">{comprobante(compra)}</p>
        </div>
      </div>

      <div className="mt-6">
        {error ? <AvisoError onReintentar={traer}>{error}</AvisoError> : !lineas ? (
          <div className="space-y-3" role="status" aria-label="Cargando artículos">{[0, 1, 2].map((i) => <Esqueleto key={i} className="h-12" />)}</div>
        ) : lineas.length === 0 ? <Vacio icono={PackageSearch} titulo="Esta compra no tiene artículos" /> : (
          <div className="overflow-hidden rounded-tarjeta border border-slate-200">
            <div className={cn(REJILLA, 'hidden min-h-[40px] bg-slate-50 px-4 text-sm font-semibold text-slate-600 sm:grid')} aria-hidden="true">
              <span>Artículo</span><span className="text-right">Cantidad</span><span className="text-right">Costo unitario</span><span className="text-right">Importe</span>
            </div>
            <ul className="divide-y divide-slate-200/80 sm:border-t sm:border-slate-200">
              {lineas.map((l) => {
                const art = porCodigo.get(String(l.cod_articulo));
                const nombre = art?.nombrearticulo || l.nombre_articulo || `Artículo ${l.cod_articulo}`;
                return (
                  <li key={l.id} className={cn(REJILLA, 'px-4 py-3 tabular-nums')}>
                    <div className="flex min-w-0 items-center gap-3">
                      <FotoArticulo articulo={art} nombre={nombre} />
                      <div className="min-w-0">
                        <p className="break-words font-medium leading-snug text-slate-950">{nombre}</p>
                        <p className="text-sm text-slate-600">{art && <span className="hidden sm:inline">Código {codigoVisible(art)}</span>}<span className="sm:hidden">{formatoCantidad(l.cantidad)} × {formatoSoles(l.precio_unitario)}</span></p>
                      </div>
                    </div>
                    <span className="hidden text-right sm:block">{formatoCantidad(l.cantidad)}</span>
                    <span className="hidden whitespace-nowrap text-right sm:block">{formatoSoles(l.precio_unitario)}</span>
                    <span className="whitespace-nowrap text-right font-semibold text-slate-950">{formatoSoles(subtotal(l))}</span>
                  </li>
                );
              })}
            </ul>
            <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-t border-slate-200 bg-slate-50 px-4 py-3.5 tabular-nums">
              <p className="text-sm text-slate-600">{plural(lineas.length, 'artículo', 'artículos')}, {plural(suma.unidades, 'unidad', 'unidades')}</p>
              <p className="flex items-baseline gap-3"><span className="text-slate-600">Total</span><strong className="text-2xl font-bold tracking-tight text-slate-950">{formatoSoles(compra.valor_compra || suma.total)}</strong></p>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};

export default CompraDetalle;
