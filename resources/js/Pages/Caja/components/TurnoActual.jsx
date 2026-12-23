// El turno en curso: cuánto efectivo debe haber y de dónde sale, qué se cobró y qué entró o salió.
import React from 'react';
import { ArrowLeftRight, LockKeyhole, Printer, ReceiptText, RefreshCw, ScanBarcode } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Aviso, Boton, Insignia, Tarjeta, Vacio } from '@/Components/kit';
import { formatoSoles } from '@/Pages/Ventas/utils/venta';
import { cuando, hace, imprimirTurno, quedoAbierto } from '../utils/caja';
import { Cobranzas, FormasPago, Movimientos } from './DetalleTurno';

const Linea = ({ nombre, valor, signo }) => (
  <div className="flex justify-between gap-4 py-2 text-slate-300">
    <dt>{nombre}</dt><dd className="whitespace-nowrap tabular-nums text-white">{signo && <span className="text-slate-400">{signo} </span>}{valor}</dd>
  </div>
);

const TurnoActual = ({ turno, actualizando, onActualizar, onMover, onCerrar }) => {
  const r = turno.resumen ?? {};
  const esperado = turno.efectivo_esperado ?? r.efectivo_esperado ?? null;
  const ve = !turno.a_ciegas && esperado !== null;
  const ventas = r.ventas ?? 0;
  const cobranzas = r.cobranzas_cantidad ?? 0;

  return (
    <div className="space-y-5">
      {quedoAbierto(turno.abierto_en) && (
        <Aviso tono="alerta" acciones={<Boton tamano="sm" onClick={onCerrar}>Cerrar ese turno</Boton>}>
          <strong className="font-semibold">Este turno quedó abierto desde otro día.</strong> Ciérralo para abrir el de hoy con tu monto inicial.
        </Aviso>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <p className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5">
          <Insignia tono="bien">Abierta</Insignia>
          <span className="text-base font-semibold text-slate-950">{turno.caja?.nombre ?? 'Turno en curso'}</span>
          <span className="text-slate-600">Desde {cuando(turno.abierto_en)} (hace {hace(turno.abierto_en)})</span>
        </p>
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap">
          <Boton icono={RefreshCw} onClick={onActualizar} cargando={actualizando}>Actualizar</Boton>
          <Boton icono={Printer} onClick={() => imprimirTurno(turno.id)}>Imprimir</Boton>
          <Boton icono={LockKeyhole} variante="oscuro" onClick={onCerrar}>Cerrar turno</Boton>
          <Boton href="/pos" variante="cobrar" icono={ScanBarcode}>Vender</Boton>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)_minmax(0,1.1fr)]">
        <section aria-label="Efectivo del turno" className="flex min-w-0 flex-col rounded-tarjeta bg-tinta-950 p-5 text-white shadow-tarjeta sm:p-6 lg:col-span-2 xl:col-span-1">
          <h2 className="text-base font-medium text-slate-300">{ve ? 'Efectivo que debe haber' : 'Tu turno'}</h2>
          <p className="mt-1 whitespace-nowrap font-precio text-6xl font-bold leading-none tracking-[-0.02em] tabular-nums">
            {ve ? formatoSoles(esperado) : <>{ventas} <span className="text-3xl font-semibold">{ventas === 1 ? 'venta' : 'ventas'}</span></>}
          </p>
          <dl className="mt-5 divide-y divide-white/10 border-t border-white/10">
            <Linea nombre="Apertura" valor={formatoSoles(turno.monto_apertura)} />
            {ve && <Linea nombre="Ventas en efectivo" signo="+" valor={formatoSoles(r.efectivo_ventas)} />}
            {ve && r.cobranzas_efectivo > 0 && <Linea nombre="Deudas cobradas en efectivo" signo="+" valor={formatoSoles(r.cobranzas_efectivo)} />}
            {!ve && cobranzas > 0 && <Linea nombre="Deudas cobradas" valor={cobranzas} />}
            <Linea nombre="Ingresos" signo="+" valor={formatoSoles(r.ingresos)} />
            <Linea nombre="Retiros" signo="−" valor={formatoSoles(r.retiros)} />
          </dl>
          {!ve && <p className="mt-4 text-sm text-slate-300">Al cerrar cuentas el efectivo; la diferencia la ve quien administra.</p>}
        </section>

        {r.formas && (
          <Tarjeta titulo="Vendido en el turno" detalle={`${ventas} ${ventas === 1 ? 'venta' : 'ventas'}`}
            acciones={<span className="text-xl font-bold tabular-nums text-slate-950">{formatoSoles(r.total)}</span>}>
            {ventas > 0 ? <FormasPago resumen={r} sinTotal /> : <Vacio icono={ReceiptText} titulo="Todavía no hay ventas" detalle="Aquí verás cuánto entró por cada forma de pago." className="px-0 py-4" />}
            {r.cobranzas?.length > 0 && (
              <>
                <h3 className="mb-1 mt-5 font-semibold text-slate-950">Deudas cobradas</h3>
                <Cobranzas filas={r.cobranzas} />
              </>
            )}
          </Tarjeta>
        )}
        <Tarjeta titulo="Ingresos y retiros" detalle="Efectivo que no es de una venta" className={cn(!r.formas && 'xl:col-span-2')}
          acciones={<Boton tamano="sm" icono={ArrowLeftRight} onClick={onMover}>Registrar</Boton>}>
          {r.movimientos?.length > 0 ? <Movimientos movimientos={r.movimientos} />
            : <Vacio icono={ArrowLeftRight} titulo="Sin ingresos ni retiros" detalle="Anota aquí el sencillo que entra o lo que se saca de la caja." className="px-0 py-4" />}
        </Tarjeta>
      </div>
    </div>
  );
};

export default TurnoActual;
