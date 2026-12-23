// Las secciones que llegan juntas en /api/reportes/ventas. Productos va aparte.
import React, { useMemo, useState } from 'react';
import { claseInput } from '@/Pages/Caja/components/comunes';
import { DIAS, TIPOS, fechaConDia, fechaHora, hora, numero, parte, serieDeDias, soles } from '../utils/reportes';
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

export const Dias = ({ datos: { dias, semana, resumen }, exportar }) => {
  const { porMes, puntos } = serieDeDias(dias);
  if (!conMovimiento(dias)) return <Panel titulo="Ventas por día"><Tabla filas={[]} columnas={[{ clave: 'dia' }]} vacio={SIN_VENTAS} /></Panel>;
  return (
    <div className="space-y-4 sm:space-y-6">
      {puntos.length > 1 && (
        <Panel titulo={porMes ? 'Ventas netas por mes' : 'Ventas netas por día'} detalle="En soles">
          <Barras puntos={puntos} descripcion={`Columnas de ventas netas por ${porMes ? 'mes' : 'día'}. Las cifras están en la tabla de abajo.`} />
        </Panel>
      )}
      <div className="grid items-start gap-4 sm:gap-6 min-[1400px]:grid-cols-[4fr_3fr]">
        <Panel titulo="Día por día" accion={<Exportar href={exportar('dias')} />}>
          <Tabla nombre="Ventas por día" filas={[...dias].reverse()} claveFila={(f) => f.dia} porPagina={15} vacio={SIN_VENTAS}
            columnas={movimiento(resumen, { clave: 'dia', titulo: 'Fecha', celda: (f) => <span className="whitespace-nowrap">{fechaConDia(f.dia)}</span> })} />
        </Panel>
        <Panel titulo="Días de la semana" detalle="Qué día se vende más. El promedio cuenta también los días sin ventas." accion={<Exportar href={exportar('semana')} />}>
          <Tabla nombre="Ventas por día de la semana" filas={semana.filter((f) => f.dias > 0)} claveFila={(f) => f.dia_semana} vacio={SIN_VENTAS} columnas={[
            { clave: 'dia_semana', titulo: 'Día', celda: (f) => DIAS[f.dia_semana] },
            { clave: 'ventas', titulo: 'Ventas', tipo: 'numero', total: numero(resumen.ventas) },
            { clave: 'neto', titulo: 'Ventas netas', tipo: 'soles', total: soles(resumen.neto) },
            { clave: 'promedio', titulo: 'Promedio por día', tipo: 'soles', principal: true },
          ]} />
        </Panel>
      </div>
    </div>
  );
};

export const Horas = ({ datos: { horas, resumen }, exportar }) => {
  const conHora = horas.filter((h) => h.hora !== null);
  return (
    <div className="space-y-4 sm:space-y-6">
      {conHora.length > 1 && (
        <Panel titulo="Ventas netas por hora" detalle="En soles, sumando todos los días del periodo">
          <Barras descripcion="Columnas de ventas netas por hora del día. Las cifras están en la tabla de abajo."
            puntos={conHora.map((h) => ({ nombre: hora(h.hora), detalle: `De ${hora(h.hora)} a ${hora((h.hora + 1) % 24)}`, valor: h.neto, ventas: h.ventas }))} />
        </Panel>
      )}
      <Panel titulo="Hora por hora" accion={<Exportar href={exportar('horas')} />}>
        <Tabla nombre="Ventas por hora" filas={horas} claveFila={(f) => f.hora ?? 'sin'} vacio={SIN_VENTAS} columnas={[
          ...movimiento(resumen, { clave: 'hora', titulo: 'Hora', celda: (f) => hora(f.hora) }),
          { clave: 'parte', titulo: 'Parte del total', orden: false, ancha: true, soloAncha: true, ancho: '28%', celda: (f) => <Proporcion valor={parte(f.neto, resumen.neto)} /> },
        ]} />
      </Panel>
    </div>
  );
};

export const Cajeros = ({ datos: { cajeros, resumen }, exportar }) => (
  <Panel titulo="Ventas por cajero" detalle="Cada devolución resta a quien la hizo, aunque la venta fuera de otra persona." accion={<Exportar href={exportar('cajeros')} />}>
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
    <Panel titulo="Ventas por forma de pago" accion={<Exportar href={exportar('formas_pago')} />}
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
        <p className="mt-3 text-[15px] text-slate-600">«Sin forma de pago registrada» son ventas guardadas sin decir cómo se pagaron, normalmente de antes del punto de venta actual.</p>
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
    <div className="space-y-4 sm:space-y-6">
      <Panel titulo="Descuentos, precios, anulaciones y devoluciones por cajero" accion={<Exportar href={exportar('control')} />}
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
      <Panel titulo="Qué pasó y quién lo autorizó" accion={<Exportar href={exportar('operaciones')} />}
        detalle="Los descuentos dentro del límite de la caja no piden permiso: solo suman en la tabla de arriba.">
        {operaciones.length > 0 && (
          <label className="mb-2 block text-[15px] font-medium text-slate-700 sm:w-60">Mostrar
            <select value={tipo} onChange={(e) => setTipo(e.target.value)} className={claseInput(false, 'pr-9')}>
              <option value="">Todo</option>
              {Object.entries(TIPOS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
            </select>
          </label>
        )}
        <Tabla nombre="Operaciones autorizadas" filas={filtradas} vacio={tipo ? 'No hay nada de este tipo en el periodo.' : 'No hubo permisos, anulaciones ni devoluciones en este periodo.'} columnas={[
          { clave: 'tipo', titulo: 'Qué pasó', celda: (f) => TIPOS[f.tipo] ?? f.tipo },
          { clave: 'fecha', titulo: 'Fecha', celda: (f) => <span className="whitespace-nowrap tabular-nums">{fechaHora(f.fecha)}</span> },
          { clave: 'cajero', titulo: 'Cajero' },
          { clave: 'autorizo', titulo: 'Autorizó' },
          { clave: 'referencia', titulo: 'Comprobante', celda: (f) => <span className="whitespace-nowrap tabular-nums">{f.referencia ?? '–'}</span> },
          { clave: 'detalle', titulo: 'Detalle', ancho: '28%' },
          { clave: 'monto', titulo: 'Monto', tipo: 'soles', principal: true },
        ]} />
        {hayMas && <p className="mt-3 text-[15px] text-slate-600">Se muestran las {operaciones.length} más recientes. Exporta para verlas todas.</p>}
      </Panel>
    </div>
  );
};
