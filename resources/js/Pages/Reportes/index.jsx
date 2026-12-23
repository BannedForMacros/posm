// Reportes de venta de la empresa (solo quien administra; el servidor lo exige).
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import { ChevronDown, Lock } from 'lucide-react';
import MainLayout from '@/Layouts/MainLayout';
import { cn } from '@/lib/utils';
import { AvisoError, Entrada, claseBoton } from '@/Pages/Caja/components/comunes';
import { pedir } from '@/Pages/Caja/utils/caja';
import Filtros from './components/Filtros';
import { Esqueleto, Exportar } from './components/Panel';
import Productos from './components/Productos';
import Resumen from './components/Resumen';
import { Cajeros, Control, Dias, FormasPago, Horas } from './components/Secciones';
import { periodos, rangoConArticulo } from './utils/reportes';

const PESTANAS = [
  { clave: 'dias', nombre: 'Por día' },
  { clave: 'horas', nombre: 'Por hora' },
  { clave: 'cajeros', nombre: 'Por cajero' },
  { clave: 'productos', nombre: 'Por producto' },
  { clave: 'pagos', nombre: 'Por forma de pago' },
  { clave: 'control', nombre: 'Control' },
];
const SECCION = { dias: Dias, horas: Horas, cajeros: Cajeros, pagos: FormasPago, control: Control };
const ES_FECHA = /^\d{4}-\d{2}-\d{2}$/;

/** Los filtros viven en la dirección: se puede recargar o compartir el mismo reporte. */
const inicial = () => {
  const q = new URLSearchParams(window.location.search);
  const mes = periodos().find((p) => p.clave === 'mes');
  const valida = ES_FECHA.test(q.get('desde')) && ES_FECHA.test(q.get('hasta'));
  return {
    pestana: PESTANAS.some((p) => p.clave === q.get('ver')) ? q.get('ver') : 'dias',
    filtros: { desde: valida ? q.get('desde') : mes.desde, hasta: valida ? q.get('hasta') : mes.hasta, caja_id: q.get('caja_id') ?? '', user_id: q.get('user_id') ?? '' },
  };
};
const consulta = (filtros) => new URLSearchParams(['desde', 'hasta', 'caja_id', 'user_id'].filter((k) => filtros[k] !== '').map((k) => [k, filtros[k]])).toString();

/** Pide `url` cuando cambia; si llega tarde una respuesta vieja, se descarta. Mientras, conserva lo anterior. */
const usePedido = (url) => {
  const [estado, setEstado] = useState({ datos: null, error: null, url: null });
  const [intento, setIntento] = useState(0);
  const turno = useRef(0);
  useEffect(() => {
    if (!url) return;
    const mio = ++turno.current;
    pedir(url).then((r) => {
      if (mio !== turno.current) return;
      setEstado((e) => (r.ok ? { datos: r.data, error: null, url } : { datos: e.datos, error: { prohibido: r.status === 403, mensaje: Object.values(r.errores)[0] ?? r.mensaje }, url }));
    });
  }, [url, intento]);
  return { ...estado, cargando: Boolean(url) && estado.url !== url, reintentar: useCallback(() => { setEstado((e) => ({ ...e, url: null })); setIntento((n) => n + 1); }, []) };
};

const SinPermiso = () => (
  <section className="mx-auto mt-6 max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:mt-16 sm:p-8">
    <Lock className="h-7 w-7 text-slate-500" aria-hidden="true" />
    <h1 className="mt-3 text-2xl font-bold text-slate-950">Solo quien administra ve los reportes</h1>
    <p className="mt-1 text-base text-slate-600">Si necesitas alguna cifra, pídesela al administrador de la empresa.</p>
    <Link href="/dashboard" className={claseBoton('primario', 'mt-6')}>Ir al inicio</Link>
  </section>
);

const Reglas = () => (
  <details className="group rounded-xl bg-white shadow-sm">
    <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-4 text-base font-semibold text-slate-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-marca-500 sm:px-6 [&::-webkit-details-marker]:hidden">
      Cómo se calculan estas cifras
      <ChevronDown className="h-5 w-5 text-slate-500 transition-transform duration-200 group-open:rotate-180" aria-hidden="true" />
    </summary>
    <ul className="max-w-[80ch] list-disc space-y-2 px-4 pb-5 pl-9 text-base text-slate-700 sm:pl-11">
      <li>Una venta anulada no cuenta en ningún total, ni siquiera el día en que se hizo. Las anulaciones se listan por la fecha en que se anularon.</li>
      <li>Una devolución resta el día en que se hizo, no el día de la venta. Por eso un día puede quedar en negativo.</li>
      <li>El ticket promedio es lo vendido entre el número de ventas, sin restar devoluciones.</li>
      <li>La caja y el cajero salen del turno en que se cobró. Al elegir una caja, no aparecen las ventas antiguas hechas sin turno.</li>
      <li>Lo vendido al crédito es parte de las ventas. Las cobranzas son pagos de esos créditos: entran a la caja, pero no son ventas nuevas.</li>
      <li>La comparación usa los mismos días del mes anterior si el periodo empieza el día 1, los mismos días de la semana anterior si dura hasta una semana, o los días justo anteriores.</li>
    </ul>
  </details>
);

const ReportesIndex = () => {
  const [{ pestana, filtros }, setVista] = useState(inicial);
  const query = useMemo(() => consulta(filtros), [filtros]);
  const general = usePedido(`/api/reportes/ventas?${query}`);
  const productos = usePedido(pestana === 'productos' ? `/api/reportes/ventas/productos?${query}` : null);

  useEffect(() => {
    window.history.replaceState(window.history.state, '', `/reportes?${query}&ver=${pestana}`);
  }, [query, pestana]);

  // En el celular la pestaña abierta puede quedar fuera de la vista.
  const abierta = useRef(null);
  useEffect(() => { 
    const b = abierta.current;
    if (b) b.parentElement.scrollLeft = b.offsetLeft - (b.parentElement.clientWidth - b.offsetWidth) / 2;
  }, [pestana, general.datos === null]);

  const exportar = (seccion) => `/api/reportes/ventas/exportar?${query}&seccion=${seccion}`;
  const { datos, error, cargando } = general;

  if (error?.prohibido) return <MainLayout><Head title="Reportes" /><SinPermiso /></MainLayout>;

  const Seccion = SECCION[pestana];
  return (
    <MainLayout>
      <Head title="Reportes" />
      <div className="w-full space-y-4 sm:space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-950">Reportes de venta</h1>
            <p className="mt-0.5 text-base text-slate-600">{rangoConArticulo(filtros.desde, filtros.hasta).replace(/^./, (l) => l.toUpperCase())}</p>
          </div>
          {datos && <Exportar href={exportar('resumen')} texto="Exportar resumen" />}
        </div>

        <Filtros filtros={filtros} opciones={datos?.filtros ?? { cajas: [], cajeros: [] }} onCambio={(f) => setVista((v) => ({ ...v, filtros: f }))} />
        <AvisoError onReintentar={general.reintentar}>{error?.mensaje}</AvisoError>

        {!datos ? !error && (
          <div className="space-y-4 sm:space-y-6" role="status" aria-label="Cargando reportes"><Esqueleto alto="h-48" /><Esqueleto alto="h-80" /></div>
        ) : (
          <Entrada className={cn('space-y-4 transition-opacity duration-150 sm:space-y-6', (cargando || error) && 'opacity-50')}>
            <Resumen resumen={datos.resumen} anterior={datos.anterior} periodo={datos.periodo} />

            <div className="relative -mx-4 flex gap-1 overflow-x-auto border-b border-slate-300 px-4 sm:mx-0 sm:px-0" role="tablist" aria-label="Secciones del reporte">
              {PESTANAS.map((p) => (
                <button key={p.clave} ref={p.clave === pestana ? abierta : undefined} type="button" role="tab" id={`tab-${p.clave}`} aria-selected={p.clave === pestana} aria-controls="seccion"
                  onClick={() => setVista((v) => ({ ...v, pestana: p.clave }))}
                  className={cn('-mb-px min-h-[48px] shrink-0 border-b-2 px-3 text-base font-semibold transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-marca-500',
                    p.clave === pestana ? 'border-marca-600 text-marca-700' : 'border-transparent text-slate-600 hover:text-slate-950')}>
                  {p.nombre}
                </button>
              ))}
            </div>
            <div id="seccion" role="tabpanel" aria-labelledby={`tab-${pestana}`} aria-busy={cargando}>
              {pestana === 'productos'
                ? <div className={cn('transition-opacity duration-150', productos.cargando && productos.datos && 'opacity-50')}>
                    <Productos datos={productos.datos} error={productos.error?.mensaje} onReintentar={productos.reintentar} exportar={exportar} />
                  </div>
                : <Seccion datos={datos} exportar={exportar} />}
            </div>
            <Reglas />
          </Entrada>
        )}
      </div>
    </MainLayout>
  );
};

export default ReportesIndex;
