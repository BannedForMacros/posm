// Cómo va el mes (o el año): cifras, gráfica, formas de pago, sucursales y lo más vendido.
import React from 'react';
import { CalendarX2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Boton, Cifras, Tarjeta, Vacio } from '@/Components/kit';
import Barras from '@/Pages/Reportes/components/Barras';
import { DIAS, MESES, diaSemana, fechaCorta, hoy, mesCorto, numero, parte, porcentaje, soles, sumarDias } from '@/Pages/Reportes/utils/reportes';
import { EnlaceTarjeta } from './Hoy';
import { FotoArticulo } from './Piezas';

const TONOS = ['bg-marca-600', 'bg-marca-300', 'bg-tinta-900', 'bg-slate-400', 'bg-marca-400', 'bg-slate-300'];

/** Todos los días del mes en su lugar: los que no vendieron en cero y los que aún no llegan sin barra. */
const diasDelMes = (dias, { anio, mes }) => {
  const primero = `${anio}-${String(mes).padStart(2, '0')}-01`;
  const porDia = new Map(dias.map((d) => [d.dia, d]));
  const puntos = [];
  for (let d = primero; d.slice(0, 7) === primero.slice(0, 7); d = sumarDias(d, 1)) {
    const v = porDia.get(d);
    puntos.push({ dia: d, nombre: String(Number(d.slice(8))), detalle: `${DIAS[diaSemana(d)]} ${fechaCorta(d)}${d === hoy() ? ', hoy' : ''}`, valor: d > hoy() ? null : v?.neto ?? 0, ventas: v?.ventas ?? 0 });
  }
  return puntos;
};

/** Los doce meses del año, o todos los meses desde la primera venta. */
const meses = (porMes, { anio }) => {
  const montos = new Map(porMes.map((m) => [m.Mes, m.MontoTotal]));
  const actual = hoy().slice(0, 7);
  if (!anio && !porMes.length) return [];
  let [a, m] = anio ? [anio, 1] : porMes[0].Mes.split('-').map(Number);
  const fin = anio ? `${anio}-12` : [porMes.at(-1).Mes, actual].sort()[0];
  const puntos = [];
  for (let k = `${a}-${String(m).padStart(2, '0')}`; k <= fin; k = `${a}-${String(m).padStart(2, '0')}`) {
    puntos.push({ dia: k, nombre: anio ? MESES[m].slice(0, 3) : mesCorto(k), detalle: `${MESES[m]} ${a}`, valor: k > actual ? null : montos.get(k) ?? 0 });
    m += 1;
    if (m > 12) { m = 1; a += 1; }
  }
  return puntos;
};

const Grafica = ({ datos, periodo }) => {
  const porDia = Boolean(datos.dias);
  const puntos = porDia ? diasDelMes(datos.dias, periodo) : meses(datos.ventasPorMes, periodo);
  const pasados = puntos.filter((p) => p.valor !== null);
  const mejor = pasados.reduce((a, p) => (p.valor > (a?.valor ?? 0) ? p : a), null);
  const promedio = pasados.length ? pasados.reduce((s, p) => s + p.valor, 0) / pasados.length : 0;
  const actual = puntos.findIndex((p) => p.dia === (porDia ? hoy() : hoy().slice(0, 7)));
  const unidad = porDia ? 'día' : 'mes';
  return (
    <Tarjeta titulo={`Ventas por ${unidad}`} className="flex flex-col [&>div]:flex [&>div]:flex-1 [&>div]:flex-col"
      acciones={actual >= 0 && (
        <p className="flex items-center gap-4 text-sm text-slate-600">
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-[3px] bg-acento-500" aria-hidden="true" /> {porDia ? 'Hoy' : 'Este mes'}</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-[3px] bg-marca-600" aria-hidden="true" /> {porDia ? 'Los demás días' : 'Los demás meses'}</span>
        </p>
      )}
      detalle={mejor && <>El mejor {unidad} fue {porDia && 'el '}{mejor.detalle.toLowerCase().replace(', hoy', ' (hoy)')}, con <span className="font-medium text-slate-950">{soles(mejor.valor)}</span>. En promedio, <span className="font-medium text-slate-950">{soles(promedio)}</span> por {unidad}.</>}>
      <Barras puntos={puntos} resaltar={actual} className="min-h-[260px] flex-1"
        descripcion={`Ventas por ${unidad} en soles: ${pasados.filter((p) => p.valor).map((p) => `${p.detalle}, ${soles(p.valor)}`).join('; ')}`} />
    </Tarjeta>
  );
};

const FormasPago = ({ formas, total }) => {
  const positivas = formas.filter((f) => f.MontoTotal > 0);
  return (
    <Tarjeta titulo="Formas de pago">
      <div className="flex h-3 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
        {positivas.map((f, i) => <span key={f.FormaPago} className={cn('min-w-[3px]', TONOS[i % TONOS.length])} style={{ width: `${parte(f.MontoTotal, total)}%` }} />)}
      </div>
      <ul className="mt-3 divide-y divide-slate-100">
        {formas.map((f) => {
          const i = positivas.indexOf(f);
          return (
            <li key={f.FormaPago} className="flex items-center gap-3 py-2.5">
              <span className={cn('h-2.5 w-2.5 shrink-0 rounded-[3px]', i < 0 ? 'bg-slate-200' : TONOS[i % TONOS.length])} aria-hidden="true" />
              <span className="min-w-0 flex-1 break-words text-slate-800">{f.FormaPago}</span>
              <span className="w-14 text-right text-sm tabular-nums text-slate-600">{porcentaje(parte(f.MontoTotal, total))}</span>
              <span className="w-[104px] whitespace-nowrap text-right font-semibold tabular-nums text-slate-950">{soles(f.MontoTotal)}</span>
            </li>
          );
        })}
      </ul>
    </Tarjeta>
  );
};

const Sucursales = ({ filas, total }) => (
  <Tarjeta titulo="Por sucursal">
    <ul className="space-y-3.5">
      {filas.map((s) => (
        <li key={s.Sucursal ?? ''}>
          <p className="flex justify-between gap-3">
            <span className="min-w-0 break-words text-slate-800">{s.Nombre || s.Sucursal || 'Sin sucursal'}</span>
            <span className="whitespace-nowrap font-semibold tabular-nums text-slate-950">{soles(s.MontoTotal)}</span>
          </p>
          <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-slate-100" aria-hidden="true"><span className="block h-full rounded-full bg-marca-600" style={{ width: `${parte(s.MontoTotal, total)}%` }} /></span>
        </li>
      ))}
    </ul>
  </Tarjeta>
);

/** Como en la góndola: el producto arriba y su etiqueta abajo. */
const MasVendidos = ({ articulos, fichas, administra }) => (
  <Tarjeta titulo="Lo más vendido" detalle="Por unidades" acciones={administra && <EnlaceTarjeta href="/reportes?ver=productos">Ver todos</EnlaceTarjeta>}>
    {articulos.length === 0 ? <p className="py-6 text-center text-slate-600">Las ventas de este periodo no tienen el detalle de sus artículos.</p> : (
      <ol className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 xl:grid-cols-6">
        {articulos.slice(0, 6).map((a, i) => (
          <li key={a.Articulo} className="flex min-w-0 flex-col">
            <div className="relative">
              <FotoArticulo nombre={a.Articulo} {...fichas[a.Articulo]} className="h-32 w-full rounded-xl" dibujo="h-20 w-20" />
              <span className="absolute left-2 top-2 grid h-7 min-w-[28px] place-items-center rounded-lg bg-white px-1.5 text-sm font-bold tabular-nums text-slate-950 shadow-tarjeta"><span className="sr-only">Puesto </span>{i + 1}</span>
            </div>
            <p className="mt-2.5 line-clamp-2 min-h-[2.5rem] text-sm font-medium leading-5 text-slate-800" title={a.Articulo}>{a.Articulo}</p>
            <p className="mt-1.5 font-precio text-[26px] font-bold leading-none tabular-nums text-slate-950">{numero(a.CantidadVendida, 2)} <span className="font-sans text-sm font-normal text-slate-600">{a.CantidadVendida === 1 ? 'vendido' : 'vendidos'}</span></p>
            <p className="mt-1 text-sm tabular-nums text-slate-600">{soles(a.MontoTotal)}</p>
          </li>
        ))}
      </ol>
    )}
  </Tarjeta>
);

// En el celular un monto de miles no cabe al tamaño de siempre sin partirse.
const monto = (n) => <span className="whitespace-nowrap text-xl sm:text-2xl">{soles(n)}</span>;

const Periodo = ({ datos, periodo, administra }) => {
  const { stats } = datos;
  if (!stats.total_transacciones && !stats.devoluciones) {
    return (
      <Tarjeta>
        <Vacio icono={CalendarX2} titulo="No hay ventas en este periodo" detalle="Elige otro mes o registra la primera venta." className="py-8">
          <Boton href="/pos" variante="cobrar">Vender</Boton>
        </Vacio>
      </Tarjeta>
    );
  }
  const varias = datos.ventasPorSucursal.length > 1;
  return (
    <div className="space-y-5">
      <Cifras cifras={[
        { nombre: 'Vendido', valor: monto(stats.total_ventas), nota: stats.devoluciones > 0 ? `Ya sin ${soles(stats.devoluciones)} en devoluciones` : null },
        { nombre: 'Ventas', valor: numero(stats.total_transacciones) },
        { nombre: 'Promedio por venta', valor: monto(stats.promedio_venta) },
        { nombre: 'Clientes distintos', valor: numero(stats.clientes_unicos) },
      ]} />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Grafica datos={datos} periodo={periodo} />
        <div className={cn('grid min-w-0 content-start gap-5', varias && 'md:grid-cols-2 xl:grid-cols-1')}>
          <FormasPago formas={datos.ventasPorFormaPago} total={stats.total_ventas} />
          {varias && <Sucursales filas={datos.ventasPorSucursal} total={stats.total_ventas} />}
        </div>
      </div>
      <MasVendidos articulos={datos.topArticulos} fichas={datos.fichas} administra={administra} />
    </div>
  );
};

export default Periodo;
