// Historial de lo que se autorizó en la caja: quién lo pidió, quién lo aprobó, qué y cuándo.
import React, { useCallback, useEffect, useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, ChevronDown, Search } from 'lucide-react';
import MainLayout from '@/Layouts/MainLayout';
import { AvisoError, Boton, Entrada, claseBoton, claseInput } from '@/Pages/Caja/components/comunes';
import { fechaHora, pedir } from '@/Pages/Caja/utils/caja';

const TIPOS = { descuento: 'Descuentos', precio: 'Cambios de precio', credito: 'Ventas al crédito', anulacion: 'Anulaciones', devolucion: 'Devoluciones', cotizacion: 'Cotizaciones largas', pin_fallido: 'PIN incorrectos' };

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

  return (
    <MainLayout>
      <Head title="Autorizaciones" />
      <div className="w-full space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-950">Autorizaciones</h1>
            <p className="mt-0.5 max-w-[70ch] text-base text-slate-600">Lo que la caja no podía hacer sola y alguien aprobó.</p>
          </div>
          <Link href="/cajas" className={claseBoton('borde')}><ArrowLeft className="h-[18px] w-[18px]" aria-hidden="true" /> Volver a Cajas</Link>
        </div>

        <AvisoError onReintentar={() => setIntento((n) => n + 1)}>{error}</AvisoError>

        <section className="rounded-xl bg-white p-4 shadow-sm sm:p-6">
          <div className="mb-4 flex flex-col gap-2 sm:flex-row">
            <div className="relative sm:w-96">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-500" aria-hidden="true" />
              <input type="search" value={busqueda} aria-label="Buscar autorización" placeholder="Persona, venta o detalle" className={claseInput(false, 'mt-0 pl-10')} onChange={(e) => setBusqueda(e.target.value)} />
            </div>
            <select value={tipo} aria-label="Filtrar por tipo" className={claseInput(false, 'mt-0 pr-9 sm:w-56')} onChange={(e) => setTipo(e.target.value)}>
              <option value="">Todo</option>
              {Object.entries(TIPOS).map(([clave, nombre]) => <option key={clave} value={clave}>{nombre}</option>)}
            </select>
          </div>

          {!datos ? !error && (
            <div className="space-y-2 motion-safe:animate-pulse" role="status" aria-label="Cargando autorizaciones">
              {[0, 1, 2, 3].map((i) => <div key={i} className="h-16 rounded-lg bg-slate-100" />)}
            </div>
          ) : datos.autorizaciones.length === 0 ? (
            <p className="py-10 text-center text-base text-slate-600">{busqueda || tipo ? 'Ninguna autorización coincide con el filtro.' : 'Aún no se ha autorizado nada. Aquí verás los descuentos, cambios de precio, créditos, anulaciones y devoluciones que se aprueben.'}</p>
          ) : (
            <Entrada>
              <ul className="divide-y divide-slate-200 border-t border-slate-200">
                {datos.autorizaciones.map((a) => (
                  <li key={a.id} className="grid gap-x-6 gap-y-1 py-3.5 text-[15px] md:grid-cols-[minmax(0,1fr)_minmax(0,20rem)_12rem] md:items-start">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-950">{a.tipo_nombre}{a.referencia && <span className="font-normal text-slate-600">, {a.referencia}</span>}</p>
                      <p className="break-words text-slate-700">{a.detalle}</p>
                    </div>
                    <p className="break-words text-slate-600">
                      {a.propia ? <>Lo hizo <strong className="font-medium text-slate-950">{a.autoriza}</strong>, que administra</>
                        : <>Lo pidió <strong className="font-medium text-slate-950">{a.solicita}</strong> y lo aprobó <strong className="font-medium text-slate-950">{a.autoriza}</strong></>}
                    </p>
                    <p className="tabular-nums text-slate-600 md:text-right">{fechaHora(a.fecha)}</p>
                  </li>
                ))}
              </ul>
              {datos.pagina < datos.paginas && <Boton icono={ChevronDown} className="mt-3 w-full" disabled={cargandoMas} onClick={verMas}>{cargandoMas ? 'Cargando…' : 'Ver más'}</Boton>}
            </Entrada>
          )}
        </section>
      </div>
    </MainLayout>
  );
};

export default Autorizaciones;
