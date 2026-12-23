// Tabla de cifras: se ordena por columna, suma al pie y en el celular pasa a lista.
import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Boton } from '@/Pages/Caja/components/comunes';
import { numero, porcentaje, soles } from '../utils/reportes';

const mostrar = (c, f) => {
  if (c.celda) return c.celda(f);
  const v = f[c.clave];
  if (v === null || v === undefined || v === '') return <span className="text-slate-500">–</span>;
  if (c.tipo === 'soles') return Number(v) === 0 ? <span className="text-slate-500">–</span> : soles(v);
  if (c.tipo === 'numero') return Number(v) === 0 ? <span className="text-slate-500">–</span> : numero(v, 4);
  return v;
};
const esCifra = (c) => c.tipo === 'soles' || c.tipo === 'numero';

/** Porcentaje con su barra: se compara de un vistazo sin perder la cifra. */
export const Proporcion = ({ valor }) => (
  <span className="flex items-center gap-3">
    <span className="h-2 min-w-[48px] flex-1 overflow-hidden rounded-full bg-marca-100" aria-hidden="true">
      <span className="block h-full rounded-full bg-marca-600" style={{ width: `${Math.min(100, valor)}%` }} />
    </span>
    <span className="w-16 shrink-0 text-right tabular-nums">{porcentaje(valor)}</span>
  </span>
);

/**
 * @param columnas [{clave, titulo, tipo?: 'soles'|'numero', celda?, total?: ReactNode, principal?: bool, ancho?, orden?: bool, soloAncha?: bool, enMovil?: (fila) => bool}]
 *   La primera es el nombre de la fila; `principal` es la cifra que se ve grande en el celular.
 */
const Tabla = ({ columnas, filas, nombre, vacio, ordenar = true, porPagina = 25, claveFila }) => {
  const [orden, setOrden] = useState(null); // null = como viene
  const [visibles, setVisibles] = useState(porPagina);
  useEffect(() => { setVisibles(porPagina); }, [filas, porPagina]);

  const ordenadas = useMemo(() => {
    if (!orden) return filas;
    const v = (f) => f[orden.clave] ?? '';
    return [...filas].sort((a, b) => orden.sentido * (typeof v(a) === 'number' && typeof v(b) === 'number' ? v(a) - v(b) : String(v(a)).localeCompare(String(v(b)), 'es')));
  }, [filas, orden]);

  if (!filas.length) return <p className="py-8 text-center text-base text-slate-600">{vacio}</p>;

  const enPantalla = ordenadas.slice(0, visibles);
  const llave = (f, i) => (claveFila ? claveFila(f) : i);
  const [titulo, ...resto] = columnas;
  const principal = columnas.find((c) => c.principal);
  const conTotal = columnas.some((c) => c.total !== undefined);
  const alternar = (c) => setOrden((o) => (o?.clave === c.clave ? { clave: c.clave, sentido: -o.sentido } : { clave: c.clave, sentido: esCifra(c) ? -1 : 1 }));

  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-[15px] text-slate-950">
          <caption className="sr-only">{nombre}</caption>
          <thead>
            <tr className="border-b border-slate-300">
              {columnas.map((c) => {
                const activa = orden?.clave === c.clave;
                const Flecha = orden?.sentido === 1 ? ArrowUp : ArrowDown;
                return (
                  <th key={c.clave} scope="col" style={{ width: c.ancho }} aria-sort={activa ? (orden.sentido === 1 ? 'ascending' : 'descending') : undefined}
                    className={cn('px-3 align-bottom font-semibold text-slate-600 first:pl-0 last:pr-0', c.soloAncha && 'hidden xl:table-cell', esCifra(c) ? 'text-right' : 'text-left')}>
                    {ordenar && c.orden !== false ? (
                      <button type="button" onClick={() => alternar(c)}
                        className={cn('inline-flex min-h-[44px] items-center gap-1 rounded text-left hover:text-slate-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-marca-500', esCifra(c) && 'flex-row-reverse text-right', activa && 'text-slate-950')}>
                        {c.titulo}<Flecha className={cn('h-4 w-4 shrink-0', !activa && 'invisible')} aria-hidden="true" />
                      </button>
                    ) : <span className="inline-flex min-h-[44px] items-center">{c.titulo}</span>}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {enPantalla.map((f, i) => (
              <tr key={llave(f, i)} className="transition-colors duration-150 hover:bg-slate-50">
                {columnas.map((c) => (
                  <td key={c.clave} className={cn('h-12 px-3 py-2 first:pl-0 last:pr-0', c.soloAncha && 'hidden xl:table-cell', esCifra(c) && 'whitespace-nowrap text-right tabular-nums', c === titulo && 'font-medium', c.principal && 'font-semibold')}>
                    {mostrar(c, f)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          {conTotal && (
            <tfoot>
              <tr className="border-t-2 border-slate-300 font-semibold">
                {columnas.map((c, i) => (
                  <td key={c.clave} className={cn('h-12 px-3 first:pl-0 last:pr-0', c.soloAncha && 'hidden xl:table-cell', esCifra(c) && 'whitespace-nowrap text-right tabular-nums')}>{i === 0 ? 'Total' : c.total}</td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      <ul className="divide-y divide-slate-200 text-[15px] md:hidden">
        {enPantalla.map((f, i) => (
          <li key={llave(f, i)} className="py-3">
            <div className="flex items-start justify-between gap-4">
              <p className="min-w-0 break-words text-base font-semibold text-slate-950">{mostrar(titulo, f)}</p>
              {principal && <p className="shrink-0 text-base font-semibold tabular-nums text-slate-950">{mostrar(principal, f)}</p>}
            </div>
            <dl className="mt-1 space-y-0.5">
              {resto.filter((c) => c !== principal && (c.enMovil?.(f) ?? true) && (c.celda || (f[c.clave] !== null && f[c.clave] !== '' && f[c.clave] !== undefined && f[c.clave] !== 0))).map((c) => (
                <div key={c.clave} className="flex items-baseline justify-between gap-4">
                  <dt className="shrink-0 text-slate-600">{c.titulo}</dt>
                  <dd className={cn('min-w-0 break-words text-right text-slate-950', c.ancha && 'w-1/2', esCifra(c) && 'tabular-nums')}>{mostrar(c, f)}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
        {conTotal && principal?.total !== undefined && (
          <li className="flex justify-between gap-4 border-t-2 border-slate-300 py-3 text-base font-semibold text-slate-950"><span>Total</span><span className="tabular-nums">{principal.total}</span></li>
        )}
      </ul>

      {filas.length > visibles && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <p className="text-[15px] text-slate-600">{numero(visibles)} de {numero(filas.length)}</p>
          <Boton icono={ChevronDown} onClick={() => setVisibles((v) => v + porPagina * 2)}>Ver más</Boton>
        </div>
      )}
    </>
  );
};

export default Tabla;
