// Las secciones que llegan juntas en /api/reportes/ventas. Productos va aparte.
import React, { useMemo, useState } from 'react';
import { Insignia, Selector } from '@/Components/kit';
import { DIAS, TIPOS, fechaConDia, fechaHora, hora, hoy, numero, parte, serieDeDias, soles } from '../utils/reportes';
import Barras from './Barras';
import Panel, { Exportar } from './Panel';
import Tabla, { Proporcion } from './Tabla';

const SIN_VENTAS = 'No hay ventas en este periodo. Prueba con otras fechas u otra caja.';

/** Columnas comunes; las devoluciones solo ocupan espacio si las hubo. */
const movimiento = (r, primera) => [
  primera,
  { clave: 'ventas', titulo: 'Ventas', tipo: 'numero', total: numero(r.ventas) },
  ...(r.devoluciones.monto > 0 ? [
    { clave: 'vendido', titulo: 'Vendido', tipo: 'soles', total: soles(r.vendido), enMovil: (f) => f.devuelto > 0 },
    { clave: 'devuelto', titulo: 'Devoluciones', tipo: 'soles', total: soles(r.devoluciones.monto) },
  ] : []),
  { clave: 'neto', titulo: 'Ventas netas', tipo: 'soles', total: soles(r.neto), principal: true },
];
const conMovimiento = (filas) => filas.some((f) => f.ventas || f.devuelto);

const GraficaHoras = ({ horas, detalle = 'En soles' }) => {
  const conHora = horas.filter((h) => h.hora !== null);
  return conHora.length > 1 && (
    <Panel titulo="Ventas netas por hora" detalle={detalle}>
      <Barras descripcion="Columnas de ventas netas por hora del día. Las cifras están en la sección Por hora."
        puntos={conHora.map((h) => ({ nombre: hora(h.hora), detalle: `De ${hora(h.hora)} a ${hora((h.hora + 1) % 24)}`, valor: h.neto, ventas: h.ventas }))} />
    </Panel>
  );
};

/** Los siete días con su barra: se ve de un vistazo cuál conviene reforzar. */
const Semana = ({ semana }) => {
  const mayor = Math.max(...semana.map((s) => s.promedio), 0);
  return (
    <ul className="space-y-3">
      {semana.map((s) => (
        <li key={s.dia_semana}>
          <p className="flex items-baseline justify-between gap-3">
            <span className={s.promedio === mayor && mayor > 0 ? 'font-semibold text-slate-950' : 'text-slate-700'}>{DIAS[s.dia_semana]}</span>
            <span className="whitespace-nowrap font-semibold tabular-nums text-slate-950">{soles(s.promedio)}</span>
          </p>
          <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-slate-100" aria-hidden="true"><span className="block h-full rounded-full bg-marca-600" style={{ width: `${parte(s.promedio, mayor)}%` }} /></span>
          <p className="mt-1 text-sm text-slate-600">{numero(s.ventas)} {s.ventas === 1 ? 'venta' : 'ventas'}, {soles(s.neto)} en {s.dias} {s.dias === 1 ? 'día' : 'días'}</p>
        </li>
      ))}
    </ul>
  );
};

export const Dias = ({ datos: { dias, semana, horas, resumen }, exportar }) => {
  const { porMes, puntos } = serieDeDias(dias);
  if (!conMovimiento(dias)) return <Panel titulo="Ventas por día" lista><Tabla filas={[]} columnas={[{ clave: 'dia' }]} vacio={SIN_VENTAS} /></Panel>;
  const mayor = Math.max(...dias.map((d) => d.neto), 0);
  const deSemana = semana.filter((f) => f.dias > 0);
  const actual = porMes ? -1 : dias.findIndex((d) => d.dia === hoy());
  return (
    <div className="space-y-5">
      {puntos.length > 1 ? (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
          <Panel titulo={porMes ? 'Ventas netas por mes' : 'Ventas netas por día'} detalle={actual >= 0 ? 'En soles. Hoy va en turquesa.' : 'En soles'} className="flex flex-col [&>div]:flex-1">
            <Barras puntos={puntos} resaltar={actual} className="h-64 sm:h-80 xl:h-full xl:min-h-[20rem]" descripcion={`Columnas de ventas netas por ${porMes ? 'mes' : 'día'}. Las cifras están en la tabla de abajo.`} />
          </Panel>
          <Panel titulo="Días de la semana" accion={<Exportar href={exportar('semana')} />}>
            <p className="-mt-2 mb-4 text-sm text-slate-600">Lo que se vende en promedio cada día, contando los que no tuvieron ventas.</p>
            <Semana semana={deSemana} />
          </Panel>
        </div>
      ) : <GraficaHoras horas={horas} />}
      <Panel titulo="Día por día" accion={<Exportar href={exportar('dias')} />} lista>
        <Tabla nombre="Ventas por día" filas={[...dias].reverse()} claveFila={(f) => f.dia} porPagina={10} vacio={SIN_VENTAS} columnas={[
          ...movimiento(resumen, { clave: 'dia', titulo: 'Fecha', celda: (f) => <span className="whitespace-nowrap">{fechaConDia(f.dia)}</span> }),
          { clave: 'parte', titulo: 'Parte del total', orden: false, ancha: true, soloAncha: true, ancho: '30%', enMovil: () => false, celda: (f) => <Proporcion valor={parte(f.neto, resumen.neto)} barra={parte(f.neto, mayor)} /> },
        ]} />
      </Panel>
    </div>
  );
};

export const Horas = ({ datos: { horas, resumen }, exportar }) => {
  const mayor = Math.max(...horas.map((h) => h.neto), 0);
  return (
    <div className="space-y-5">
      <GraficaHoras horas={horas} detalle="En soles, sumando todos los días del periodo" />
      <Panel titulo="Hora por hora" accion={<Exportar href={exportar('horas')} />} lista>
        <Tabla nombre="Ventas por hora" filas={horas} claveFila={(f) => f.hora ?? 'sin'} vacio={SIN_VENTAS} columnas={[
          ...movimiento(resumen, { clave: 'hora', titulo: 'Hora', celda: (f) => hora(f.hora) }),
          { clave: 'parte', titulo: 'Parte del total', orden: false, ancha: true, soloAncha: true, ancho: '28%', celda: (f) => <Proporcion valor={parte(f.neto, resumen.neto)} barra={parte(f.neto, mayor)} /> },
        ]} />
      </Panel>
    </div>
  );
};

export const Cajeros = ({ datos: { cajeros, resumen }, exportar }) => (
  <Panel titulo="Ventas por cajero" detalle="Cada devolución resta a quien la hizo, aunque la venta fuera de otra persona." accion={<Exportar href={exportar('cajeros')} />} lista>
    <Tabla nombre="Ventas por cajero" filas={cajeros.filter((c) => c.ventas || c.devuelto)} claveFila={(f) => f.user_id ?? f.cajero} vacio={SIN_VENTAS} columnas={[
      ...movimiento(resumen, { clave: 'cajero', titulo: 'Cajero' }),
      { clave: 'ticket', titulo: 'Ticket promedio', tipo: 'soles', total: soles(resumen.ticket) },
      { clave: 'parte', titulo: 'Parte del total', orden: false, ancha: true, soloAncha: true, ancho: '22%', celda: (f) => <Proporcion valor={parte(f.neto, resumen.neto)} /> },
    ]} />
  </Panel>
);

export const FormasPago = ({ datos: { formas_pago: formas, resumen }, exportar }) => {
  const sinRegistro = formas.find((f) => f.id === null);
  return (
    <Panel titulo="Ventas por forma de pago" lista accion={<Exportar href={exportar('formas_pago')} />}
      detalle="Una venta pagada en dos partes suma en cada forma solo lo que se pagó con ella. El vuelto no cuenta.">
      <Tabla nombre="Ventas por forma de pago" filas={formas} claveFila={(f) => f.id ?? 'sin'} vacio={SIN_VENTAS} columnas={[
        { clave: 'forma', titulo: 'Forma de pago' },
        { clave: 'operaciones', titulo: 'Pagos', tipo: 'numero' },
        ...(resumen.devoluciones.monto > 0 ? [
          { clave: 'cobrado', titulo: 'Cobrado', tipo: 'soles', total: soles(resumen.vendido) },
          { clave: 'devuelto', titulo: 'Devoluciones', tipo: 'soles', total: soles(resumen.devoluciones.monto) },
        ] : []),
        { clave: 'neto', titulo: 'Neto', tipo: 'soles', total: soles(resumen.neto), principal: true },
        { clave: 'parte', titulo: 'Parte del total', orden: false, ancha: true, ancho: '28%', celda: (f) => <Proporcion valor={parte(f.neto, resumen.neto)} /> },
      ]} />
      {sinRegistro && sinRegistro.cobrado > 0 && (
        <p className="border-t border-slate-200 px-5 py-3 text-sm text-slate-600">«Sin forma de pago registrada» son ventas guardadas sin decir cómo se pagaron, normalmente de antes del punto de venta actual.</p>
      )}
    </Panel>
  );
};

const ConCantidad = ({ monto, n }) => (n
  ? <>{soles(monto)} <span className="text-slate-600 md:block">en {numero(n)}</span></>
  : <span className="text-slate-500">–</span>);

export const Control = ({ datos: { cajeros, operaciones, hay_mas_operaciones: hayMas, resumen }, exportar }) => {
  const [tipo, setTipo] = useState('');
  const vigilados = useMemo(() => cajeros.map((c) => ({ ...c, parte_descuento: parte(c.descuentos_manuales, c.vendido + c.descuentos) }))
    .filter((c) => c.descuentos_manuales || c.precios_cambiados || c.anuladas || c.devoluciones || c.autorizaciones)
    .sort((a, b) => (b.descuentos_manuales + b.rebaja_precios + b.monto_anulado + b.devuelto) - (a.descuentos_manuales + a.rebaja_precios + a.monto_anulado + a.devuelto)), [cajeros]);
  const filtradas = useMemo(() => operaciones.filter((o) => !tipo || o.tipo === tipo), [operaciones, tipo]);
  const total = (campo) => cajeros.reduce((s, c) => s + c[campo], 0);

  return (
    <div className="space-y-5">
      <Panel titulo="Descuentos, precios, anulaciones y devoluciones por cajero" lista accion={<Exportar href={exportar('control')} />}
        detalle="Los descuentos de promociones no se cuentan aquí. Una cifra alta no prueba nada por sí sola: compárala con lo que vende cada quien.">
        <Tabla nombre="Control por cajero" filas={vigilados} claveFila={(f) => f.user_id ?? f.cajero} vacio="Nadie dio descuentos, cambió precios, anuló ni devolvió ventas en este periodo." columnas={[
          { clave: 'cajero', titulo: 'Cajero', ancho: '18%' },
          { clave: 'descuentos_manuales', titulo: 'Descuentos', tipo: 'soles', total: soles(total('descuentos_manuales')), principal: true },
          { clave: 'parte_descuento', titulo: '% de lo que vendió', tipo: 'numero', celda: (f) => (f.parte_descuento ? `${numero(f.parte_descuento, 1)} %` : '–') },
          { clave: 'precios_cambiados', titulo: 'Precios cambiados', tipo: 'numero', total: numero(total('precios_cambiados')) },
          { clave: 'rebaja_precios', titulo: 'Rebaja por precio', tipo: 'soles', total: soles(total('rebaja_precios')) },
          { clave: 'monto_anulado', titulo: 'Anulaciones', tipo: 'soles', total: soles(resumen.anuladas.monto), celda: (f) => <ConCantidad monto={f.monto_anulado} n={f.anuladas} /> },
          { clave: 'devuelto', titulo: 'Devoluciones', tipo: 'soles', total: soles(resumen.devoluciones.monto), celda: (f) => <ConCantidad monto={f.devuelto} n={f.devoluciones} /> },
          { clave: 'autorizaciones', titulo: 'Permisos pedidos', tipo: 'numero', total: numero(total('autorizaciones')) },
        ]} />
      </Panel>
      <Panel titulo="Qué pasó y quién lo autorizó" lista
        detalle="Los descuentos dentro del límite de la caja no piden permiso: solo suman en la tabla de arriba."
        accion={(
          <>
            {operaciones.length > 0 && (
              <Selector aria-label="Mostrar" valor={tipo} onCambio={setTipo}>
                <option value="">Todo</option>
                {Object.entries(TIPOS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
              </Selector>
            )}
            <Exportar href={exportar('operaciones')} tamano="md" />
          </>
        )}>
        <Tabla nombre="Operaciones autorizadas" filas={filtradas} vacio={tipo ? 'No hay nada de este tipo en el periodo.' : 'No hubo permisos, anulaciones ni devoluciones en este periodo.'} columnas={[
          { clave: 'tipo', titulo: 'Qué pasó', celda: (f) => <Insignia tono={f.tipo === 'anulacion' ? 'mal' : f.tipo === 'devolucion' ? 'alerta' : 'marca'}>{TIPOS[f.tipo] ?? f.tipo}</Insignia> },
          { clave: 'fecha', titulo: 'Fecha', celda: (f) => <span className="whitespace-nowrap tabular-nums">{fechaHora(f.fecha)}</span> },
          { clave: 'cajero', titulo: 'Cajero' },
          { clave: 'autorizo', titulo: 'Autorizó' },
          { clave: 'referencia', titulo: 'Comprobante', celda: (f) => <span className="whitespace-nowrap tabular-nums">{f.referencia ?? '–'}</span> },
          { clave: 'detalle', titulo: 'Detalle', ancho: '28%' },
          { clave: 'monto', titulo: 'Monto', tipo: 'soles', principal: true },
        ]} />
        {hayMas && <p className="border-t border-slate-200 px-5 py-3 text-sm text-slate-600">Se muestran las {operaciones.length} más recientes. Exporta para verlas todas.</p>}
      </Panel>
    </div>
  );
};
