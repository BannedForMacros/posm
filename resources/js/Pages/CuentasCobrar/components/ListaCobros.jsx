// Cobros ya recibidos: de un cliente (dentro de una ventana) o de todos, con búsqueda en el servidor.
import React, { useCallback, useEffect, useState } from 'react';
import { ChevronDown, Printer, Receipt } from 'lucide-react';
import { Acciones, AvisoError, Boton, BotonIcono, Buscador, Esqueleto, ListaConTabla, Vacio } from '@/Components/kit';
import { fechaHora, pedir } from '@/Pages/Caja/utils/caja';
import { DosLineas, Lista, plural } from '@/Pages/Compras/components/Lista';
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

  const cobros = datos?.cobranzas ?? [];
  const recibo = (c) => <BotonIcono icono={Printer} etiqueta={`Imprimir recibo de ${formatoSoles(c.monto)} de ${c.cliente}`} onClick={() => imprimirRecibo(c.id)} />;
  const forma = (c) => `${c.forma}${c.referencia ? `, op. ${c.referencia}` : ''}`;
  const monto = (c) => <span className="whitespace-nowrap text-base font-semibold tabular-nums text-slate-950">{formatoSoles(c.monto)}</span>;
  const mas = datos && datos.pagina < datos.paginas && <div className="border-t border-slate-200 p-4"><Boton icono={ChevronDown} className="w-full" cargando={cargandoMas} onClick={verMas}>Ver más cobros</Boton></div>;
  const avisoError = error && <AvisoError onReintentar={cargar}>{error}</AvisoError>;

  if (clienteId) {
    return (
      <>
        {error && <div className="p-5">{avisoError}</div>}
        {!datos ? !error && <div className="space-y-3 p-5" role="status" aria-label="Cargando cobros">{[0, 1, 2].map((i) => <Esqueleto key={i} className="h-12" />)}</div>
          : cobros.length === 0 ? <Vacio icono={Receipt} titulo="Todavía no ha pagado nada" detalle="Aquí quedará cada pago de sus ventas al crédito." /> : (
            <ul className="divide-y divide-slate-200/80">
              {cobros.map((c) => (
                <li key={c.id} className="flex items-center gap-3 px-5 py-3">
                  <DosLineas className="flex-1" titulo={`Venta ${c.comprobante}`} detalle={<>{fechaHora(c.fecha)}{c.usuario && `, cobró ${c.usuario}`}</>} />
                  <div className="text-right">{monto(c)}<span className="block break-all text-sm text-slate-600">{forma(c)}</span></div>
                  {recibo(c)}
                </li>
              ))}
            </ul>
          )}
        {mas}
      </>
    );
  }

  const columnas = [
    { name: 'Fecha', selector: (c) => c.fecha, width: '210px', cell: (c) => <span className="whitespace-nowrap tabular-nums">{fechaHora(c.fecha)}</span> },
    { name: 'Cliente', selector: (c) => c.cliente, grow: 2, cell: (c) => <DosLineas titulo={c.cliente} detalle={`Venta ${c.comprobante}`} /> },
    { name: 'Cómo pagó', selector: (c) => c.forma, grow: 1.3, cell: (c) => <div className="min-w-0"><p>{c.forma}</p>{c.referencia && <p className="break-all text-sm text-slate-600">Operación {c.referencia}</p>}</div> },
    { name: 'Cobró', selector: (c) => c.usuario ?? '', grow: 1.2, cell: (c) => <span className="break-words">{c.usuario ?? 'Sin dato'}</span> },
    { name: 'Monto', selector: (c) => c.monto, right: true, width: '140px', cell: monto },
    { name: '', width: '76px', right: true, cell: (c) => <Acciones>{recibo(c)}</Acciones> },
  ];
  return (
    <div className="space-y-5">
      {avisoError}
      <ListaConTabla filtros={<Buscador valor={busqueda} onCambio={setBusqueda} placeholder="Cliente, documento, venta u operación" />} resumen={datos?.total > 0 && plural(datos.total, 'cobro', 'cobros')}>
        <Lista columnas={columnas} datos={cobros} cargando={!datos && !error} buscando={Boolean(busqueda.trim())} pagination={false} porPagina={Infinity}
          vacio={<Vacio icono={Receipt} titulo="Aún no hay cobros" detalle="Aparecerán aquí cuando un cliente pague su deuda." />}
          tarjeta={(c) => (
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <DosLineas titulo={c.cliente} detalle={`Venta ${c.comprobante}`} />
                <p className="text-sm tabular-nums text-slate-600">{fechaHora(c.fecha)}</p>
              </div>
              <div className="text-right">{monto(c)}<span className="block break-all text-sm text-slate-600">{forma(c)}</span></div>
              {recibo(c)}
            </div>
          )} />
        {mas}
      </ListaConTabla>
    </div>
  );
};

export default ListaCobros;
