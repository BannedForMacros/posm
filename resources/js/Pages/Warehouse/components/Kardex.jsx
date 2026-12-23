// Kardex de un artículo en un almacén: cada movimiento con lo que entró, lo que salió y el saldo que quedó.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRightLeft, Flag } from 'lucide-react';
import { Aviso, AvisoError, Boton, Esqueleto, Pestanas, Vacio } from '@/Components/kit';
import { foco } from '@/Components/kit/base';
import { cn } from '@/lib/utils';
import { cantidad, contar } from '@/Pages/ArticuloManage/utils/articulo';
import { fecha, hora, signo, traer } from '@/Pages/Inventario/utils/stock';
import { IconoMovimiento, tipoDe } from './TipoMovimiento';

const dia = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const PERIODOS = {
  todo: { nombre: 'Todo', rango: () => [null, null] },
  hoy: { nombre: 'Hoy', rango: (h) => [dia(h), dia(h)] },
  mes: { nombre: 'Este mes', rango: (h) => [dia(new Date(h.getFullYear(), h.getMonth(), 1)), dia(h)] },
  anterior: { nombre: 'Mes pasado', rango: (h) => [dia(new Date(h.getFullYear(), h.getMonth() - 1, 1)), dia(new Date(h.getFullYear(), h.getMonth(), 0))] },
};

const REJILLA = 'grid grid-cols-[minmax(0,1fr)_4rem_4rem] items-center gap-x-3 sm:grid-cols-[minmax(0,1fr)_5rem_5rem_5.5rem] sm:gap-x-4';
const saldoTexto = (n) => (n < 0 ? `−${cantidad(-n)}` : cantidad(n));

const Cifra = ({ nombre, valor, className }) => (
  <div className="min-w-0 bg-white px-4 py-3">
    <dt className="text-sm text-slate-600">{nombre}</dt>
    <dd className={cn('mt-0.5 text-xl font-bold tracking-tight text-slate-950', className)}>{valor}</dd>
  </div>
);

/** Primera línea: con cuánto se arranca. */
const Arranque = ({ titulo, detalle, saldo }) => (
  <div className={cn(REJILLA, 'px-2 py-3')}>
    <div className="flex min-w-0 items-center gap-3">
      <span className="hidden h-11 w-11 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-700 sm:grid"><Flag className="h-5 w-5" aria-hidden="true" /></span>
      <div className="min-w-0"><p className="font-semibold text-slate-950">{titulo}</p>{detalle && <p className="text-sm text-slate-600">{detalle}</p>}</div>
    </div>
    <span /><span className="hidden sm:block" />
    <span className="text-right text-lg font-bold tabular-nums text-slate-950">{saldoTexto(saldo)}</span>
  </div>
);

/**
 * @param item      { almacen_id, cod_articulo }
 * @param unidad    abreviatura para el stock
 * @param onVerDocumento (documento) => void
 */
const Kardex = ({ item, unidad = '', onVerDocumento }) => {
  const [periodo, setPeriodo] = useState('todo');
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');
  const [trayendo, setTrayendo] = useState(false);
  const turno = useRef(0);
  const { almacen_id: almacen, cod_articulo: articulo } = item;

  const traerPagina = useCallback(async (pagina) => {
    const mio = ++turno.current;
    const [desde, hasta] = PERIODOS[periodo].rango(new Date());
    const q = new URLSearchParams({ almacen_id: almacen, cod_articulo: articulo, pagina, ...(desde && { desde, hasta }) });
    setError('');
    if (pagina === 1) setDatos(null);
    setTrayendo(true);
    try {
      const d = await traer(`/api/kardex?${q}`, 'No se pudo cargar el kardex.');
      if (mio === turno.current) setDatos((a) => ({ ...d, pagina, movimientos: pagina === 1 ? d.movimientos : [...(a?.movimientos ?? []), ...d.movimientos] }));
    } catch (e) {
      if (mio === turno.current) setError(e.message);
    }
    if (mio === turno.current) setTrayendo(false);
  }, [almacen, articulo, periodo]);
  useEffect(() => { traerPagina(1); }, [traerPagina]);

  const conRango = periodo !== 'todo';
  return (
    <>
      <Pestanas etiqueta="Periodo" valor={periodo} onCambio={setPeriodo} opciones={Object.entries(PERIODOS).map(([valor, p]) => ({ valor, nombre: p.nombre }))} className="mb-4" />
      <AvisoError onReintentar={() => traerPagina(1)} className="mb-4">{error}</AvisoError>
      {!datos ? !error && <div className="space-y-3" role="status" aria-label="Cargando"><Esqueleto className="h-[74px]" />{Array.from({ length: 4 }).map((_, i) => <Esqueleto key={i} className="h-14" />)}</div> : (
        <>
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-tarjeta border border-slate-200 bg-slate-200 sm:grid-cols-4">
            <Cifra nombre={conRango ? 'Saldo anterior' : 'Stock inicial'} valor={saldoTexto(datos.saldo_anterior)} />
            <Cifra nombre="Entró" valor={datos.entro ? `+${cantidad(datos.entro)}` : '0'} className={datos.entro ? 'text-emerald-700' : ''} />
            <Cifra nombre="Salió" valor={datos.salio ? `−${cantidad(datos.salio)}` : '0'} className={datos.salio ? 'text-red-700' : ''} />
            <Cifra nombre={conRango ? 'Saldo del periodo' : 'Queda'} className={datos.saldo_final < 0 ? 'text-red-700' : ''} valor={<>{saldoTexto(datos.saldo_final)}{unidad && <span className="ml-1 text-base font-medium text-slate-600">{unidad}</span>}</>} />
          </dl>
          {!datos.cuadra && <Aviso tono="alerta" className="mt-3">El stock dice {saldoTexto(datos.stock)}, pero sus movimientos suman {saldoTexto(datos.calculado)}. La diferencia viene de cambios antiguos que no dejaron documento.</Aviso>}

          {datos.movimientos.length === 0 && (
            <Vacio icono={ArrowRightLeft} titulo={conRango ? 'Sin movimientos en este periodo' : 'Sin movimientos'} detalle={conRango ? 'Elige Todo para ver la historia completa.' : 'Aquí aparecerán sus compras, ventas y devoluciones.'} className="py-10" />
          )}
          {datos.movimientos.length > 0 && (
            <>
              <div className={cn(REJILLA, 'mt-5 border-b border-slate-200 px-2 pb-2 text-sm font-semibold text-slate-600')} aria-hidden="true">
                <span>{contar(datos.total, 'movimiento')}</span>
                <span className="text-right sm:hidden">Cambio</span><span className="hidden text-right sm:block">Entra</span><span className="hidden text-right sm:block">Sale</span><span className="text-right">Saldo</span>
              </div>
              <ul className="divide-y divide-slate-100">
                {datos.movimientos.map((m) => {
                  const s = signo(m.tipo_movimiento);
                  const tono = tipoDe(m.tipo_movimiento).texto;
                  return (
                    <li key={m.id}>
                      <button type="button" onClick={() => onVerDocumento({ ...m, id: m.documento_id, operacion: { descripcion: m.operacion } })} className={cn(REJILLA, 'w-full rounded-lg px-2 py-2.5 text-left transition-colors duration-150 hover:bg-marca-50', foco)}>
                        <span className="flex min-w-0 items-center gap-3">
                          <IconoMovimiento tipo={m.tipo_movimiento} className="max-sm:hidden" />
                          <span className="min-w-0">
                            <span className="block font-semibold leading-snug text-slate-950">{m.operacion ?? tipoDe(m.tipo_movimiento).nombre}</span>
                            {m.referencia && <span className="block break-words text-sm text-slate-800">{m.referencia}</span>}
                            <span className="block text-sm text-slate-600">{fecha(m.fecha)}, {hora(m.fecha)}{m.usuario && <span className="max-sm:hidden"> · {m.usuario}</span>}</span>
                          </span>
                        </span>
                        <span className={cn('text-right text-lg font-bold tabular-nums sm:hidden', tono)}>{s > 0 ? '+' : s < 0 ? '−' : ''}{cantidad(m.cantidad)}</span>
                        <span className={cn('hidden text-right text-lg font-bold tabular-nums sm:block', tono)}>{s > 0 && cantidad(m.cantidad)}</span>
                        <span className={cn('hidden text-right text-lg font-bold tabular-nums sm:block', tono)}>{s < 0 && cantidad(m.cantidad)}</span>
                        <span className={cn('text-right text-lg font-bold tabular-nums', m.saldo < 0 ? 'text-red-700' : 'text-slate-950')}>{saldoTexto(m.saldo)}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              {datos.hay_mas
                ? <Boton variante="suave" className="mt-2 w-full" cargando={trayendo} onClick={() => traerPagina(datos.pagina + 1)}>Ver más</Boton>
                : <div className="border-t border-slate-200">{conRango ? <Arranque titulo="Saldo anterior" detalle="Lo que había al empezar el periodo" saldo={datos.saldo_anterior} /> : <Arranque titulo="Stock inicial" detalle={datos.inicial_en ? `Anotado el ${fecha(datos.inicial_en)}` : 'No se anotó: empezó en cero'} saldo={datos.stock_inicial} />}</div>}
            </>
          )}
        </>
      )}
    </>
  );
};
export default Kardex;
