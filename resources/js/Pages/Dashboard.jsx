// Inicio: qué está pasando ahora en el negocio y cómo va el mes.
// Quien cobra con cierre a ciegas ve un inicio sin montos en vez de las cifras.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Head } from '@inertiajs/react';
import { BarChart3 } from 'lucide-react';
import MainLayout from '@/Layouts/MainLayout';
import { cn } from '@/lib/utils';
import { AvisoError, Boton, EncabezadoPagina, Entrada, Esqueleto, Selector } from '@/Components/kit';
import { pedir } from '@/Pages/Caja/utils/caja';
import { DIAS, MESES, diaSemana, hoy } from '@/Pages/Reportes/utils/reportes';
import { CajasAhora, Hoy } from './Dashboard/Hoy';
import InicioCaja from './Dashboard/InicioCaja';
import { PorAgotarse, UltimasVentas } from './Dashboard/Pendientes';
import Periodo from './Dashboard/Periodo';

const Cargando = () => (
  <div className="space-y-5" role="status" aria-label="Cargando el inicio">
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]"><Esqueleto className="h-80 rounded-tarjeta" /><Esqueleto className="h-80 rounded-tarjeta" /></div>
    <Esqueleto className="h-24 rounded-tarjeta" />
    <Esqueleto className="h-80 rounded-tarjeta" />
  </div>
);

const Dashboard = () => {
  const [periodo, setPeriodo] = useState(null); // null = que lo elija el servidor
  const [estado, setEstado] = useState({ respuesta: null, error: null, cargando: true });
  const turno = useRef(0);

  const cargar = useCallback(async (p) => {
    const mio = ++turno.current;
    setEstado((e) => ({ ...e, cargando: true, error: null }));
    const q = new URLSearchParams({ limite: 6, ...(p ? { ...(p.mes && { mes: p.mes }), ...(p.anio && { anio: p.anio }) } : { predeterminado: 1 }) });
    const r = await pedir(`/api/dashboard/graficos?${q}`);
    if (mio !== turno.current) return; // llegó tarde: ya se pidió otro periodo
    setEstado((e) => ({ respuesta: r.ok ? r.data : e.respuesta, error: r.ok ? null : r.mensaje, cargando: false }));
  }, []);
  useEffect(() => { cargar(periodo); }, [cargar, periodo]);

  const { respuesta, error, cargando } = estado;
  if (respuesta?.restringido) return <MainLayout><Head title="Inicio" /><InicioCaja /></MainLayout>;

  const fecha = hoy();
  const [anioHoy, mesHoy] = [Number(fecha.slice(0, 4)), Number(fecha.slice(5, 7))];
  const elegido = periodo ?? respuesta?.periodo ?? { mes: mesHoy, anio: anioHoy };
  const cambiar = (campo) => (v) => setPeriodo({ ...elegido, [campo]: v === '' ? null : Number(v) });
  const anios = respuesta?.anios ?? [elegido.anio].filter(Boolean);
  const esActual = elegido.mes === mesHoy && elegido.anio === anioHoy;
  const titulo = elegido.mes ? `${MESES[elegido.mes]} ${elegido.anio ?? 'de todos los años'}` : elegido.anio ? `Año ${elegido.anio}` : 'Todas las ventas';
  const { data } = respuesta ?? {};

  return (
    <MainLayout>
      <Head title="Inicio" />
      <div className="space-y-5">
        <EncabezadoPagina titulo="Inicio" descripcion={`${DIAS[diaSemana(fecha)]} ${Number(fecha.slice(8))} de ${MESES[mesHoy].toLowerCase()} de ${anioHoy}`}
          acciones={respuesta?.administra && <Boton href="/reportes" icono={BarChart3}>Ver reportes</Boton>} />
        <AvisoError onReintentar={() => cargar(periodo)}>{error}</AvisoError>
        {!data ? !error && <Cargando /> : (
          <>
            <Entrada className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
              <Hoy hoy={data.hoy} />
              <CajasAhora cajas={data.cajas} />
            </Entrada>
            <Entrada retraso={0.05} className={cn('grid gap-5', data.porAgotarse && 'lg:grid-cols-2')}>
              <UltimasVentas ventas={data.ultimasVentas} />
              {data.porAgotarse && <PorAgotarse datos={data.porAgotarse} />}
            </Entrada>
            <Entrada retraso={0.1} className="space-y-4 pt-3">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-xl font-bold tracking-tight text-slate-950">{titulo}</h2>
                  {!periodo && !esActual && <p className="mt-0.5 text-slate-600">Este mes aún no tiene ventas. Ves el último mes que las tuvo.</p>}
                </div>
                <div className="flex w-full gap-2 sm:w-auto">
                  <Selector aria-label="Mes" valor={elegido.mes ?? ''} onCambio={cambiar('mes')} className="min-w-0 flex-1 sm:flex-none">
                    <option value="">Todos los meses</option>
                    {MESES.slice(1).map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
                  </Selector>
                  <Selector aria-label="Año" valor={elegido.anio ?? ''} onCambio={cambiar('anio')} className="min-w-0 flex-1 sm:flex-none">
                    <option value="">Todos los años</option>
                    {anios.map((a) => <option key={a} value={a}>{a}</option>)}
                  </Selector>
                </div>
              </div>
              <div className={cn('transition-opacity duration-150', (cargando || error) && 'opacity-50')} aria-busy={cargando}>
                <Periodo datos={data} periodo={respuesta.periodo} administra={respuesta.administra} />
              </div>
            </Entrada>
          </>
        )}
      </div>
    </MainLayout>
  );
};

export default Dashboard;
