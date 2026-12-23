// Panel de inicio. Quien cobra con cierre a ciegas ve un inicio sin montos en vez de las cifras.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Head, Link, usePage } from '@inertiajs/react';
import { BarChart3, ScanBarcode, ShoppingCart, UserRound, Wallet } from 'lucide-react';
import MainLayout from '@/Layouts/MainLayout';
import { cn } from '@/lib/utils';
import { AvisoError, Entrada, claseBoton, claseInput } from '@/Pages/Caja/components/comunes';
import { cuando, pedir } from '@/Pages/Caja/utils/caja';
import Barras from '@/Pages/Reportes/components/Barras';
import Panel, { Esqueleto } from '@/Pages/Reportes/components/Panel';
import Tabla, { Proporcion } from '@/Pages/Reportes/components/Tabla';
import { MESES, hoy, mesCorto, numero, parte, soles } from '@/Pages/Reportes/utils/reportes';

const Cifra = ({ nombre, valor }) => (
  <div className="min-w-0">
    <dt className="text-[15px] text-slate-600">{nombre}</dt>
    <dd className="break-words text-2xl font-semibold text-slate-950">{valor}</dd>
  </div>
);

const Montos = ({ datos, periodo }) => {
  const { stats, ventasPorDia, ventasPorMes, ventasPorFormaPago, topArticulos, ventasPorSucursal } = datos;
  if (!stats.total_transacciones && !stats.devoluciones) {
    return (
      <Panel>
        <div className="py-10 text-center">
          <p className="text-lg font-semibold text-slate-950">No hay ventas en este periodo</p>
          <p className="mt-1 text-base text-slate-600">Elige otro mes o registra la primera venta.</p>
          <Link href="/pos" className={claseBoton('primario', 'mt-5')}><ScanBarcode className="h-[18px] w-[18px]" aria-hidden="true" /> Vender</Link>
        </div>
      </Panel>
    );
  }
  const unMes = periodo.mes && periodo.anio;
  const mes = periodo.mes ? MESES[periodo.mes].toLowerCase() : '';
  const puntos = unMes
    ? ventasPorDia.map((d) => ({ nombre: String(d.Dia), detalle: `${d.Dia} de ${mes}`, valor: d.MontoTotal }))
    : ventasPorMes.map((m) => ({ nombre: mesCorto(m.Mes), valor: m.MontoTotal }));
  const mayor = topArticulos[0]?.CantidadVendida ?? 0;

  return (
    <div className="space-y-4 sm:space-y-6">
      <section aria-label="Resumen" className="grid gap-6 rounded-xl bg-white p-4 shadow-sm sm:p-6 lg:grid-cols-[minmax(280px,2fr)_5fr]">
        <div>
          <h2 className="text-base font-medium text-slate-600">Total de ventas</h2>
          <p className="mt-1 break-words text-4xl font-bold tracking-tight text-slate-950 2xl:text-5xl">{soles(stats.total_ventas)}</p>
          {stats.devoluciones > 0 && <p className="mt-2 text-[15px] text-slate-600">Ya descuenta {soles(stats.devoluciones)} en devoluciones.</p>}
        </div>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-4 border-t border-slate-200 pt-5 sm:grid-cols-3 lg:content-center lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
          <Cifra nombre="Número de ventas" valor={numero(stats.total_transacciones)} />
          <Cifra nombre="Promedio por venta" valor={soles(stats.promedio_venta)} />
          <Cifra nombre="Clientes distintos" valor={numero(stats.clientes_unicos)} />
        </dl>
      </section>

      {/* Dos columnas independientes: así la tabla corta no deja un hueco junto a la larga. */}
      <div className="grid items-start gap-4 sm:gap-6 xl:grid-cols-[3fr_2fr]">
        <div className="min-w-0 space-y-4 sm:space-y-6">
          <Panel titulo={unMes ? 'Ventas por día' : 'Ventas por mes'} detalle="En soles">
            <Barras puntos={puntos} descripcion={`Ventas por ${unMes ? 'día' : 'mes'}: ${puntos.map((p) => `${p.nombre}, ${soles(p.valor)}`).join('; ')}`} />
          </Panel>
          <Panel titulo="Artículos más vendidos" detalle="Por cantidad">
            <Tabla nombre="Artículos más vendidos" ordenar={false} filas={topArticulos} claveFila={(f) => f.Articulo} vacio="Las ventas de este periodo no tienen detalle de artículos." columnas={[
              { clave: 'Articulo', titulo: 'Artículo' },
              { clave: 'barra', titulo: 'Cantidad', ancha: true, ancho: '32%', celda: (f) => (
                <span className="flex items-center gap-3">
                  <span className="h-2 min-w-[48px] flex-1 overflow-hidden rounded-full bg-marca-100" aria-hidden="true"><span className="block h-full rounded-full bg-marca-600" style={{ width: `${parte(f.CantidadVendida, mayor)}%` }} /></span>
                  <span className="w-16 shrink-0 text-right tabular-nums">{numero(f.CantidadVendida, 2)}</span>
                </span>
              ) },
              { clave: 'MontoTotal', titulo: 'Monto', tipo: 'soles', principal: true },
            ]} />
          </Panel>
        </div>
        <div className="min-w-0 space-y-4 sm:space-y-6">
          <Panel titulo="Ventas por forma de pago">
            <Tabla nombre="Ventas por forma de pago" ordenar={false} filas={ventasPorFormaPago} claveFila={(f) => f.FormaPago} vacio="No hay pagos registrados." columnas={[
              { clave: 'FormaPago', titulo: 'Forma de pago' },
              { clave: 'MontoTotal', titulo: 'Monto', tipo: 'soles', total: soles(stats.total_ventas), principal: true },
              { clave: 'parte', titulo: 'Parte del total', ancha: true, ancho: '36%', celda: (f) => <Proporcion valor={parte(f.MontoTotal, stats.total_ventas)} /> },
            ]} />
          </Panel>
          <Panel titulo="Ventas por sucursal">
            <Tabla nombre="Ventas por sucursal" ordenar={false} filas={ventasPorSucursal} claveFila={(f) => f.Sucursal ?? ''} vacio="No hay ventas." columnas={[
              { clave: 'Sucursal', titulo: 'Sucursal', celda: (f) => f.Nombre || f.Sucursal || 'Sin sucursal' },
              { clave: 'MontoTotal', titulo: 'Monto', tipo: 'soles', total: soles(stats.total_ventas), principal: true },
              { clave: 'parte', titulo: 'Parte del total', ancha: true, ancho: '36%', celda: (f) => <Proporcion valor={parte(f.MontoTotal, stats.total_ventas)} /> },
            ]} />
          </Panel>
        </div>
      </div>
    </div>
  );
};

/** Inicio para quien cobra: su turno y vender. Ningún monto. */
const InicioCaja = () => {
  const { auth } = usePage().props;
  const [caja, setCaja] = useState({ turno: null, error: null, cargando: true });
  const cargar = useCallback(async () => {
    setCaja((c) => ({ ...c, cargando: true, error: null }));
    const r = await pedir('/api/caja/turno-actual');
    setCaja({ turno: r.ok ? r.data.turno : null, error: r.ok ? null : r.mensaje, cargando: false });
  }, []);
  useEffect(() => { cargar(); }, [cargar]);
  const { turno, cargando, error } = caja;
  const grande = 'min-h-[64px] flex-1 px-6 text-lg sm:flex-none sm:min-w-[220px]';

  return (
    <div className="space-y-4 sm:space-y-6">
      <section className="rounded-xl bg-white p-5 shadow-sm sm:p-8">
        <h1 className="break-words text-3xl font-bold tracking-tight text-slate-950">Hola, {auth.user.name.split(' ')[0]}</h1>
        {cargando ? <div className="mt-3 h-6 w-64 rounded bg-slate-100 motion-safe:animate-pulse" role="status" aria-label="Cargando tu turno" /> : !error && (
          <p className="mt-2 text-lg text-slate-600">
            {turno
              ? <><span className="font-semibold text-green-700">Tu turno está abierto</span> en {turno.caja?.nombre ?? 'tu caja'} desde {cuando(turno.abierto_en)}</>
              : 'Aún no abres tu caja. Ábrela para empezar a vender.'}
          </p>
        )}
        <AvisoError className="mt-4" onReintentar={cargar}>{error}</AvisoError>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Link href={turno || error ? '/pos' : '/caja'} className={claseBoton('primario', cn(grande, cargando && 'pointer-events-none opacity-60'))} aria-disabled={cargando}>
            {turno || error || cargando ? <><ScanBarcode className="h-6 w-6" aria-hidden="true" /> Empezar a vender</> : <><Wallet className="h-6 w-6" aria-hidden="true" /> Abrir mi caja</>}
          </Link>
          {(turno || error) && <Link href="/caja" className={claseBoton('borde', grande)}><Wallet className="h-6 w-6" aria-hidden="true" /> Mi turno</Link>}
        </div>
      </section>
      <nav aria-label="Otras tareas" className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <Link href="/ventas" className={claseBoton('suave')}><ShoppingCart className="h-[18px] w-[18px]" aria-hidden="true" /> Buscar una venta</Link>
        <Link href="/clientes" className={claseBoton('suave')}><UserRound className="h-[18px] w-[18px]" aria-hidden="true" /> Clientes</Link>
      </nav>
      <p className="px-4 text-[15px] text-slate-600">Las cifras de venta las ve quien administra la empresa.</p>
    </div>
  );
};

const Dashboard = () => {
  const [periodo, setPeriodo] = useState(null); // null = que lo elija el servidor
  const [estado, setEstado] = useState({ respuesta: null, error: null, cargando: true });
  const turno = useRef(0);

  const cargar = useCallback(async (p) => {
    const mio = ++turno.current;
    setEstado((e) => ({ ...e, cargando: true, error: null }));
    const q = new URLSearchParams({ limite: 10, ...(p ? { ...(p.mes && { mes: p.mes }), ...(p.anio && { anio: p.anio }) } : { predeterminado: 1 }) });
    const r = await pedir(`/api/dashboard/graficos?${q}`);
    if (mio !== turno.current) return; // llegó tarde: ya se pidió otro periodo
    setEstado((e) => ({ respuesta: r.ok ? r.data : e.respuesta, error: r.ok ? null : r.mensaje, cargando: false }));
  }, []);
  useEffect(() => { cargar(periodo); }, [cargar, periodo]);

  const { respuesta, error, cargando } = estado;
  if (respuesta?.restringido) return <MainLayout><Head title="Inicio" /><Entrada><InicioCaja /></Entrada></MainLayout>;

  const elegido = periodo ?? respuesta?.periodo ?? { mes: Number(hoy().slice(5, 7)), anio: Number(hoy().slice(0, 4)) };
  const cambiar = (campo) => (e) => setPeriodo({ ...elegido, [campo]: e.target.value === '' ? null : Number(e.target.value) });
  const anios = respuesta?.anios ?? [elegido.anio].filter(Boolean);
  const esActual = elegido.mes === Number(hoy().slice(5, 7)) && elegido.anio === Number(hoy().slice(0, 4));

  return (
    <MainLayout>
      <Head title="Dashboard" />
      <div className="w-full space-y-4 sm:space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-950">Dashboard</h1>
            {!periodo && respuesta && !esActual && <p className="mt-0.5 text-base text-slate-600">Este mes aún no tiene ventas. Ves el último mes que las tuvo.</p>}
          </div>
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <select aria-label="Mes" value={elegido.mes ?? ''} onChange={cambiar('mes')} className={claseInput(false, 'mt-0 w-auto flex-1 pr-9 sm:flex-none')}>
              <option value="">Todos los meses</option>
              {MESES.slice(1).map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
            </select>
            <select aria-label="Año" value={elegido.anio ?? ''} onChange={cambiar('anio')} className={claseInput(false, 'mt-0 w-auto flex-1 pr-9 sm:flex-none')}>
              <option value="">Todos los años</option>
              {anios.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
            {respuesta?.administra && <Link href="/reportes" className={claseBoton('borde', 'w-full sm:w-auto')}><BarChart3 className="h-[18px] w-[18px]" aria-hidden="true" /> Ver reportes</Link>}
          </div>
        </div>

        <AvisoError onReintentar={() => cargar(periodo)}>{error}</AvisoError>
        {!respuesta ? !error && (
          <div className="space-y-4 sm:space-y-6" role="status" aria-label="Cargando el panel"><Esqueleto alto="h-36" /><Esqueleto alto="h-80" /></div>
        ) : (
          <Entrada className={cn('transition-opacity duration-150', (cargando || error) && 'opacity-50')}>
            <Montos datos={respuesta.data} periodo={respuesta.periodo} />
          </Entrada>
        )}
      </div>
    </MainLayout>
  );
};

export default Dashboard;
