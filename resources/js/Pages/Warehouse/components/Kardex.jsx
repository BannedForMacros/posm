// Historia de un artículo en un almacén: con cuánto empezó, qué entró, qué salió y cuánto queda.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRightLeft, ChevronRight } from 'lucide-react';
import { AvisoError, Boton, Esqueleto, Vacio } from '@/Components/kit';
import { foco } from '@/Components/kit/base';
import { cn } from '@/lib/utils';
import { cantidad, contar } from '@/Pages/ArticuloManage/utils/articulo';
import { fecha, hora, signo, traer } from '@/Pages/Inventario/utils/stock';
import { CantidadMovida, IconoMovimiento, origenDe, tipoDe } from './TipoMovimiento';

const PASO = 30;

const Cifra = ({ nombre, valor, className }) => (
  <div className="min-w-0 bg-white px-4 py-3">
    <dt className="text-sm text-slate-600">{nombre}</dt>
    <dd className={cn('mt-0.5 text-xl font-bold tracking-tight text-slate-950', className)}>{valor}</dd>
  </div>
);

/**
 * @param item      { almacen_id, cod_articulo, stock }
 * @param unidad    abreviatura para el stock
 * @param onVerDocumento (documento) => void
 */
const Kardex = ({ item, unidad = '', onVerDocumento }) => {
  const [datos, setDatos] = useState(null); // { movimientos, inicial }
  const [error, setError] = useState('');
  const [visibles, setVisibles] = useState(PASO);
  const turno = useRef(0);
  const { almacen_id: almacen, cod_articulo: articulo } = item;

  const cargar = useCallback(async () => {
    const mio = ++turno.current;
    setDatos(null);
    setError('');
    setVisibles(PASO);
    try {
      const [movimientos, inicial] = await Promise.all([
        traer(`/api/warehouse-movements?almacen_id=${almacen}&product_id=${articulo}`, 'No se pudieron cargar los movimientos.'),
        traer(`/api/inventario-inicial/stock?almacen_id=${almacen}&cod_articulo=${articulo}`, 'No se pudo cargar el stock inicial.'),
      ]);
      if (mio === turno.current) setDatos({ movimientos, inicial: Number(inicial.stock_inicial) || 0 });
    } catch (e) {
      if (mio === turno.current) setError(e.message);
    }
  }, [almacen, articulo]);
  useEffect(() => { cargar(); }, [cargar]);

  if (error) return <AvisoError onReintentar={cargar}>{error}</AvisoError>;
  if (!datos) return <div className="space-y-3" role="status" aria-label="Cargando"><Esqueleto className="h-[74px]" />{Array.from({ length: 4 }).map((_, i) => <Esqueleto key={i} className="h-14" />)}</div>;

  const { movimientos, inicial } = datos;
  const sumar = (s) => movimientos.reduce((t, m) => t + (signo(m.warehouse_document?.tipo_movimiento) === s ? Number(m.cantidad) || 0 : 0), 0);
  const entro = sumar(1);
  const salio = sumar(-1);
  const calculado = Math.round((inicial + entro - salio) * 10000) / 10000;
  const actual = Number(item.stock);
  const cuadra = Math.abs(calculado - actual) < 0.0001;

  return (
    <>
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-tarjeta border border-slate-200 bg-slate-200 sm:grid-cols-4">
        <Cifra nombre="Inicial" valor={cantidad(inicial)} />
        <Cifra nombre="Entró" valor={entro ? `+${cantidad(entro)}` : '0'} className={entro ? 'text-emerald-700' : ''} />
        <Cifra nombre="Salió" valor={salio ? `−${cantidad(salio)}` : '0'} className={salio ? 'text-red-700' : ''} />
        <Cifra nombre="Queda" valor={<>{cantidad(actual)}{unidad && <span className="ml-1 text-base font-medium text-slate-600">{unidad}</span>}</>} />
      </dl>
      {!cuadra && <p className="mt-2 text-sm text-slate-600">Según estos movimientos deberían quedar {cantidad(calculado)}. Hubo cambios de stock que no dejaron documento.</p>}

      {movimientos.length === 0 ? (
        <Vacio icono={ArrowRightLeft} titulo="Sin movimientos" detalle="Aquí aparecerán sus compras, ventas y devoluciones." className="py-10" />
      ) : (
        <>
          <h3 className="mt-5 font-semibold text-slate-950">{contar(movimientos.length, 'movimiento')}</h3>
          <ul className="mt-1 divide-y divide-slate-100">
            {movimientos.slice(0, visibles).map((m) => {
              const doc = m.warehouse_document ?? {};
              const detalle = [origenDe(doc), doc.user?.name].filter(Boolean).join(' · ');
              return (
                <li key={m.id}>
                  <button type="button" onClick={() => onVerDocumento({ ...doc, id: m.warehouse_document_id })} aria-label={`Ver documento ${m.warehouse_document_id}`}
                    className={cn('-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-lg px-2 py-2.5 text-left transition-colors duration-150 hover:bg-marca-50', foco)}>
                    <IconoMovimiento tipo={doc.tipo_movimiento} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-slate-950">{doc.operacion?.descripcion ?? tipoDe(doc.tipo_movimiento).nombre}</span>
                      <span className="block text-sm text-slate-600">{fecha(doc.fecha)}, {hora(doc.fecha)}{detalle && <span className="max-sm:block"><span className="max-sm:hidden"> · </span>{detalle}</span>}</span>
                    </span>
                    <CantidadMovida tipo={doc.tipo_movimiento} valor={m.cantidad} className="text-lg" />
                    <ChevronRight className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
          {movimientos.length > visibles && <Boton variante="suave" className="mt-2 w-full" onClick={() => setVisibles((n) => n + PASO)}>Ver {Math.min(PASO, movimientos.length - visibles)} más</Boton>}
        </>
      )}
    </>
  );
};
export default Kardex;
