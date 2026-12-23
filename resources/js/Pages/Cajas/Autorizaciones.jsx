// Historial de lo que se autorizó en la caja: quién lo pidió, quién lo aprobó, qué y cuándo.
import React, { useCallback, useEffect, useState } from 'react';
import { ChevronDown, SearchX, ShieldCheck } from 'lucide-react';
import { AvisoError, Boton, Buscador, Esqueleto, ListaConTabla, Pagina, Selector, Vacio } from '@/Components/kit';
import { fechaHora, pedir } from '@/Pages/Caja/utils/caja';
import IconoTipo from './components/IconoTipo';
import { TIPOS } from './utils/autorizaciones';

const Fuerte = ({ children }) => <strong className="font-semibold text-slate-950">{children}</strong>;

const Autorizaciones = () => {
  const [busqueda, setBusqueda] = useState('');
  const [tipo, setTipo] = useState('');
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');
  const [cargandoMas, setCargandoMas] = useState(false);

  const traer = useCallback((pagina) => pedir(`/api/autorizaciones?${new URLSearchParams({
    pagina, ...(tipo ? { tipo } : {}), ...(busqueda.trim() ? { buscar: busqueda.trim() } : {}),
  })}`), [tipo, busqueda]);

  const [intento, setIntento] = useState(0);
  useEffect(() => {
    let vigente = true;
    const reloj = setTimeout(async () => {
      const r = await traer(1);
      if (!vigente) return;
      setError(r.ok ? '' : r.mensaje);
      if (r.ok) setDatos(r.data);
    }, busqueda ? 300 : 0);
    return () => { vigente = false; clearTimeout(reloj); };
  }, [traer, busqueda, intento]);

  const verMas = async () => {
    setCargandoMas(true);
    const r = await traer(datos.pagina + 1);
    setCargandoMas(false);
    setError(r.ok ? '' : r.mensaje);
    if (r.ok) setDatos((d) => ({ ...r.data, autorizaciones: [...d.autorizaciones, ...r.data.autorizaciones.filter((a) => !d.autorizaciones.some((x) => x.id === a.id))] }));
  };
  const filtrando = Boolean(busqueda || tipo);
  const columnas = 'lg:grid-cols-[minmax(0,1fr)_minmax(0,18rem)_12rem] lg:gap-x-6';

  return (
    <Pagina titulo="Autorizaciones" descripcion="Lo que la caja no podía hacer sola y alguien aprobó." volver={{ href: '/cajas', nombre: 'Cajas' }}>
      <AvisoError onReintentar={() => setIntento((n) => n + 1)}>{error}</AvisoError>

      <ListaConTabla
        filtros={(
          <>
            <Buscador valor={busqueda} onCambio={setBusqueda} placeholder="Persona, venta o detalle" className="sm:w-96" />
            <Selector aria-label="Filtrar por tipo" valor={tipo} onCambio={setTipo} className="w-full sm:w-auto">
              <option value="">Todos los tipos</option>
              {Object.entries(TIPOS).map(([clave, t]) => <option key={clave} value={clave}>{t.nombre}</option>)}
            </Selector>
          </>
        )}
        resumen={datos && `${datos.total} ${datos.total === 1 ? 'autorización' : 'autorizaciones'}`}>
        <div className="border-t border-slate-200">
          {!datos ? !error && (
            <div className="space-y-3 p-5" role="status" aria-label="Cargando autorizaciones">{[0, 1, 2, 3, 4].map((i) => <Esqueleto key={i} className="h-12" />)}</div>
          ) : datos.autorizaciones.length === 0 ? (
            filtrando ? <Vacio icono={SearchX} titulo="Sin coincidencias" detalle="Prueba con otra palabra o quita los filtros."><Boton onClick={() => { setBusqueda(''); setTipo(''); }}>Ver todas</Boton></Vacio>
              : <Vacio icono={ShieldCheck} titulo="Aún no se ha autorizado nada" detalle="Aquí verás los descuentos, cambios de precio, créditos, anulaciones y devoluciones que se aprueben." />
          ) : (
            <>
              <div className={`hidden bg-slate-50 px-5 py-3 text-sm font-semibold text-slate-600 lg:grid ${columnas}`} aria-hidden="true"><span className="pl-12">Qué se autorizó</span><span>Quién</span><span className="text-right">Cuándo</span></div>
              <ul className="divide-y divide-slate-100 lg:border-t lg:border-slate-200">
                {datos.autorizaciones.map((a) => (
                  <li key={a.id} className={`grid gap-y-1 px-5 py-3.5 lg:items-center ${columnas}`}>
                    <div className="flex min-w-0 items-start gap-3">
                      <IconoTipo tipo={a.tipo} />
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-950">{a.tipo_nombre}{a.referencia && <span className="font-normal tabular-nums text-slate-600">, {a.referencia}</span>}</p>
                        <p className="break-words text-slate-700">{a.detalle}</p>
                      </div>
                    </div>
                    <p className="break-words pl-12 text-slate-600 lg:pl-0">
                      {a.propia ? <>Lo hizo <Fuerte>{a.autoriza}</Fuerte>, que administra</> : <>Lo pidió <Fuerte>{a.solicita}</Fuerte> y lo aprobó <Fuerte>{a.autoriza}</Fuerte></>}
                    </p>
                    <p className="whitespace-nowrap pl-12 text-sm tabular-nums text-slate-600 lg:pl-0 lg:text-right">{fechaHora(a.fecha)}</p>
                  </li>
                ))}
              </ul>
              {datos.pagina < datos.paginas && <div className="border-t border-slate-100 p-4"><Boton icono={ChevronDown} className="w-full" cargando={cargandoMas} onClick={verMas}>{cargandoMas ? 'Cargando…' : 'Ver más'}</Boton></div>}
            </>
          )}
        </div>
      </ListaConTabla>
    </Pagina>
  );
};

export default Autorizaciones;
