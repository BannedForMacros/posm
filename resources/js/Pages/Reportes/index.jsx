// Reportes de venta de la empresa (solo quien administra; el servidor lo exige).
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Lock } from 'lucide-react';
import { AvisoError, Boton, Entrada, Esqueleto, Pagina, Pestanas, Tarjeta, Vacio, claseTarjeta, foco } from '@/Components/kit';
import { cn } from '@/lib/utils';
import { pedir } from '@/Pages/Caja/utils/caja';
import Filtros from './components/Filtros';
import { Exportar } from './components/Panel';
import Productos from './components/Productos';
import Resumen from './components/Resumen';
import { Cajeros, Control, Dias, FormasPago, Horas } from './components/Secciones';
import { periodos, rangoConArticulo } from './utils/reportes';

const PESTANAS = [
  { valor: 'dias', nombre: 'Por día' },
  { valor: 'horas', nombre: 'Por hora' },
  { valor: 'cajeros', nombre: 'Por cajero' },
  { valor: 'productos', nombre: 'Por producto' },
  { valor: 'pagos', nombre: 'Por forma de pago' },
  { valor: 'control', nombre: 'Control' },
];
const SECCION = { dias: Dias, horas: Horas, cajeros: Cajeros, pagos: FormasPago, control: Control };
const ES_FECHA = /^\d{4}-\d{2}-\d{2}$/;

/** Los filtros viven en la dirección: se puede recargar o compartir el mismo reporte. */
const inicial = () => {
  const q = new URLSearchParams(window.location.search);
  const mes = periodos().find((p) => p.clave === 'mes');
  const valida = ES_FECHA.test(q.get('desde')) && ES_FECHA.test(q.get('hasta'));
  return {
    pestana: PESTANAS.some((p) => p.valor === q.get('ver')) ? q.get('ver') : 'dias',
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
  <Pagina titulo="Reportes">
    <Tarjeta>
      <Vacio icono={Lock} titulo="Solo quien administra ve los reportes" detalle="Si necesitas alguna cifra, pídesela al administrador de la empresa.">
        <Boton href="/dashboard" variante="primario">Ir al inicio</Boton>
      </Vacio>
    </Tarjeta>
  </Pagina>
);

const Reglas = () => (
  <details className={cn(claseTarjeta, 'group')}>
    <summary className={cn('flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-3 rounded-tarjeta px-5 font-semibold text-slate-950 [&::-webkit-details-marker]:hidden', foco)}>
      Cómo se calculan estas cifras
      <ChevronDown className="h-5 w-5 text-slate-500 transition-transform duration-200 group-open:rotate-180" aria-hidden="true" />
    </summary>
    <ul className="list-disc gap-x-12 space-y-2 px-5 pb-5 pl-10 text-slate-700 lg:columns-2 [&>li]:break-inside-avoid">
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
  const secciones = useRef(null);
  useEffect(() => {
    const b = secciones.current?.querySelector('[aria-selected=true]');
    if (b) b.parentElement.scrollLeft = b.offsetLeft - b.parentElement.offsetLeft - (b.parentElement.clientWidth - b.offsetWidth) / 2;
  }, [pestana, general.datos === null]);

  const exportar = (seccion) => `/api/reportes/ventas/exportar?${query}&seccion=${seccion}`;
  const { datos, error, cargando } = general;

  if (error?.prohibido) return <SinPermiso />;

  const Seccion = SECCION[pestana];
  return (
    <Pagina titulo="Reportes de venta" pestana="Reportes" descripcion={rangoConArticulo(filtros.desde, filtros.hasta).replace(/^./, (l) => l.toUpperCase())}
      acciones={datos && <Exportar href={exportar('resumen')} texto="Exportar resumen" tamano="md" />}>
      <Filtros filtros={filtros} opciones={datos?.filtros ?? { cajas: [], cajeros: [] }} onCambio={(f) => setVista((v) => ({ ...v, filtros: f }))} />
      <AvisoError onReintentar={general.reintentar}>{error?.mensaje}</AvisoError>

      {!datos ? !error && (
        <div className="space-y-5" role="status" aria-label="Cargando reportes"><Esqueleto className="h-56 rounded-tarjeta" /><Esqueleto className="h-96 rounded-tarjeta" /></div>
      ) : (
        <Entrada className={cn('space-y-5 transition-opacity duration-150', (cargando || error) && 'opacity-50')}>
          <Resumen resumen={datos.resumen} anterior={datos.anterior} periodo={datos.periodo} />
          <div ref={secciones}><Pestanas etiqueta="Secciones del reporte" valor={pestana} opciones={PESTANAS} onCambio={(v) => setVista((e) => ({ ...e, pestana: v }))} /></div>
          <div role="tabpanel" aria-label={PESTANAS.find((p) => p.valor === pestana).nombre} aria-busy={cargando}>
            {pestana === 'productos'
              ? <div className={cn('transition-opacity duration-150', productos.cargando && productos.datos && 'opacity-50')}>
                  <Productos datos={productos.datos} error={productos.error?.mensaje} onReintentar={productos.reintentar} exportar={exportar} />
                </div>
              : <Seccion datos={datos} exportar={exportar} />}
          </div>
          <Reglas />
        </Entrada>
      )}
    </Pagina>
  );
};

export default ReportesIndex;
