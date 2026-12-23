// Cobros ya recibidos: de un cliente o de todos, con búsqueda en el servidor.
import React, { useCallback, useEffect, useState } from 'react';
import { ChevronDown, Printer, Search } from 'lucide-react';
import { AvisoError, Boton, claseInput } from '@/Pages/Caja/components/comunes';
import { fechaHora, pedir } from '@/Pages/Caja/utils/caja';
import { formatoSoles } from '@/Pages/Ventas/utils/venta';
import { imprimirRecibo } from './CobroDeuda';

const ListaCobros = ({ clienteId = null }) => {
  const [busqueda, setBusqueda] = useState('');
  const [datos, setDatos] = useState(null); // { cobranzas, pagina, paginas, total }
  const [error, setError] = useState('');
  const [cargandoMas, setCargandoMas] = useState(false);

  const traer = useCallback((pagina) => pedir(`/api/cuentas-cobrar/cobranzas?${new URLSearchParams({
    pagina, ...(busqueda.trim() ? { buscar: busqueda.trim() } : {}), ...(clienteId ? { cliente_id: clienteId } : {}),
  })}`), [busqueda, clienteId]);

  const cargar = useCallback(() => {
    let vigente = true;
    traer(1).then((r) => {
      if (!vigente) return;
      setError(r.ok ? '' : r.mensaje);
      if (r.ok) setDatos(r.data);
    });
    return () => { vigente = false; };
  }, [traer]);

  useEffect(() => {
    if (!busqueda) return cargar();
    let cancelar;
    const reloj = setTimeout(() => { cancelar = cargar(); }, 300);
    return () => { clearTimeout(reloj); cancelar?.(); };
  }, [cargar, busqueda]);

  const verMas = async () => {
    setCargandoMas(true);
    const r = await traer(datos.pagina + 1);
    setCargandoMas(false);
    setError(r.ok ? '' : r.mensaje);
    // Un cobro nuevo corre las páginas: no se repite el que ya se ve.
    if (r.ok) setDatos((d) => ({ ...r.data, cobranzas: [...d.cobranzas, ...r.data.cobranzas.filter((c) => !d.cobranzas.some((x) => x.id === c.id))] }));
  };

  return (
    <div>
      {!clienteId && (
        <div className="relative mb-4 sm:w-96">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-500" aria-hidden="true" />
          <input type="search" value={busqueda} aria-label="Buscar cobro" placeholder="Cliente, documento, venta u operación" className={claseInput(false, 'mt-0 pl-10')} onChange={(e) => setBusqueda(e.target.value)} />
        </div>
      )}
      <AvisoError onReintentar={cargar} className="mb-3">{error}</AvisoError>
      {!datos ? !error && (
        <div className="space-y-2 motion-safe:animate-pulse" role="status" aria-label="Cargando cobros">
          {[0, 1, 2].map((i) => <div key={i} className="h-14 rounded-lg bg-slate-100" />)}
        </div>
      ) : datos.cobranzas.length === 0 ? (
        <p className="py-8 text-center text-base text-slate-600">
          {busqueda ? 'Ningún cobro coincide con tu búsqueda.' : clienteId ? 'Este cliente todavía no ha pagado nada de sus ventas al crédito.' : 'Aún no hay cobros. Aparecerán aquí cuando un cliente pague su deuda.'}
        </p>
      ) : (
        <>
          <ul className="divide-y divide-slate-200 border-t border-slate-200">
            {datos.cobranzas.map((c) => (
              <li key={c.id} className="flex flex-col gap-x-6 gap-y-1 py-3 text-[15px] sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  {!clienteId && <p className="break-words text-base font-semibold text-slate-950">{c.cliente}</p>}
                  <p className={clienteId ? 'text-slate-950' : 'text-slate-600'}>Venta {c.comprobante}. Recibió {c.usuario ?? '—'}, {fechaHora(c.fecha)}</p>
                </div>
                <div className="flex items-center justify-between gap-4 sm:justify-end">
                  <p className="sm:text-right">
                    <span className="block whitespace-nowrap text-base font-semibold tabular-nums text-slate-950">{formatoSoles(c.monto)}</span>
                    <span className="block break-all text-slate-600">{c.forma}{c.referencia && `, op. ${c.referencia}`}</span>
                  </p>
                  <Boton icono={Printer} className="shrink-0" onClick={() => imprimirRecibo(c.id)} aria-label={`Imprimir recibo de ${formatoSoles(c.monto)} de ${c.cliente}`}>Recibo</Boton>
                </div>
              </li>
            ))}
          </ul>
          {datos.pagina < datos.paginas && <Boton icono={ChevronDown} className="mt-3 w-full" disabled={cargandoMas} onClick={verMas}>{cargandoMas ? 'Cargando…' : 'Ver más cobros'}</Boton>}
        </>
      )}
    </div>
  );
};

export default ListaCobros;
