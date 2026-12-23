// Caja: abrir turno, turno en curso (efectivo, cobros, ingresos y retiros), cierre e historial.
import React, { useCallback, useEffect, useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import { ArrowLeftRight, CheckCircle2, LockKeyhole, Printer, RefreshCw, ScanBarcode, Settings2 } from 'lucide-react';
import MainLayout from '@/Layouts/MainLayout';
import Modal from '@/Components/ui/Modal';
import { cn } from '@/lib/utils';
import { toast } from '@/Pages/ArticuloManage/hooks/useArticulos';
import { formatoSoles } from '@/Pages/Ventas/utils/venta';
import AperturaCaja from './components/AperturaCaja';
import CierreModal from './components/CierreModal';
import MovimientoModal from './components/MovimientoModal';
import HistorialTurnos from './components/HistorialTurnos';
import DetalleTurno, { Cobranzas, FormasPago, Movimientos } from './components/DetalleTurno';
import { AvisoError, Boton, Diferencia, Entrada, claseBoton } from './components/comunes';
import { cuando, imprimirTurno, pedir } from './utils/caja';

const Cifra = ({ nombre, valor, detalle, fuerte = false }) => (
  <div className="min-w-0">
    <dt className="text-[15px] text-slate-600">{nombre}</dt>
    <dd className={cn('mt-0.5 break-words font-bold tabular-nums text-slate-950', fuerte ? 'text-2xl sm:text-3xl' : 'text-xl sm:text-2xl')}>{valor}</dd>
    {detalle && <dd className="mt-0.5 text-[15px] text-slate-600">{detalle}</dd>}
  </div>
);

const TurnoActual = ({ turno, actualizando, onActualizar, onMover, onCerrar }) => {
  const r = turno.resumen ?? {};
  const esperado = turno.efectivo_esperado ?? r.efectivo_esperado ?? null;
  const ve = !turno.a_ciegas;
  const cobranzas = r.cobranzas_cantidad ?? 0;

  return (
    <section className="rounded-xl bg-white p-4 shadow-sm sm:p-6">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
        <div className="min-w-0">
          <h2 className="break-words text-xl font-bold text-slate-950">{turno.caja?.nombre ?? 'Turno en curso'}</h2>
          <p className="text-base text-slate-600">
            <span className="font-medium text-green-700">Abierta</span> {cuando(turno.abierto_en)}, turno {turno.id}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          <Link href="/pos" className={claseBoton('primario', 'col-span-2')}><ScanBarcode className="h-[18px] w-[18px]" aria-hidden="true" /> Ir a vender</Link>
          <Boton icono={ArrowLeftRight} onClick={onMover}>Ingreso o retiro</Boton>
          <Boton variante="oscuro" icono={LockKeyhole} onClick={onCerrar}>Cerrar turno</Boton>
          <Boton icono={Printer} onClick={() => imprimirTurno(turno.id)}>Imprimir</Boton>
          <Boton icono={RefreshCw} onClick={onActualizar} disabled={actualizando}>{actualizando ? 'Actualizando…' : 'Actualizar'}</Boton>
        </div>
      </div>

      <dl className="mt-6 grid grid-cols-2 gap-x-4 gap-y-5 border-y border-slate-200 py-5 lg:grid-flow-col lg:auto-cols-fr lg:grid-cols-none">
        {ve && esperado !== null && <div className="col-span-2 lg:col-span-1"><Cifra fuerte nombre="Efectivo que debe haber" valor={formatoSoles(esperado)} /></div>}
        {ve && r.total !== undefined
          ? <Cifra nombre="Vendido" valor={formatoSoles(r.total)} detalle={`${r.ventas ?? 0} ${r.ventas === 1 ? 'venta' : 'ventas'}`} />
          : <Cifra nombre="Ventas" valor={r.ventas ?? 0} />}
        {cobranzas > 0 && (ve
          ? <Cifra nombre="Deudas cobradas" valor={formatoSoles((r.cobranzas ?? []).reduce((a, f) => a + f.monto, 0))} detalle={`${cobranzas} ${cobranzas === 1 ? 'cobro' : 'cobros'}`} />
          : <Cifra nombre="Deudas cobradas" valor={cobranzas} />)}
        <Cifra nombre="Apertura" valor={formatoSoles(turno.monto_apertura)} />
        <Cifra nombre="Ingresos" valor={formatoSoles(r.ingresos)} />
        <Cifra nombre="Retiros" valor={formatoSoles(r.retiros)} />
      </dl>

      <div className={cn('mt-6 grid gap-x-10 gap-y-6', r.formas && 'lg:grid-cols-2')}>
        {r.formas && (
          <div>
            <h3 className="mb-1 text-base font-semibold text-slate-950">Ventas por forma de pago</h3>
            <FormasPago resumen={r} />
            {r.cobranzas?.length > 0 && (
              <>
                <h3 className="mb-1 mt-6 text-base font-semibold text-slate-950">Deudas cobradas</h3>
                <Cobranzas resumen={r} />
              </>
            )}
          </div>
        )}
        <div>
          <h3 className="mb-1 text-base font-semibold text-slate-950">Ingresos y retiros</h3>
          <Movimientos movimientos={r.movimientos} />
        </div>
      </div>
    </section>
  );
};

const ResultadoCierre = ({ turno, onNuevo, abriendo }) => {
  const ve = !turno.a_ciegas && turno.diferencia !== null && turno.diferencia !== undefined;
  return (
    <section className="mx-auto w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8" aria-live="polite">
      <div className="flex items-center gap-3">
        <CheckCircle2 className="h-7 w-7 shrink-0 text-green-700" aria-hidden="true" />
        <h2 className="text-2xl font-bold text-slate-950">Turno cerrado</h2>
      </div>
      <p className="mt-1 text-base text-slate-600">{turno.caja?.nombre ? `${turno.caja.nombre}, turno ${turno.id}` : `Turno ${turno.id}`}</p>
      <dl className="mt-6 space-y-2 border-y border-slate-200 py-5 text-base">
        {ve && <div className="flex justify-between gap-3 text-slate-600"><dt>Debía haber</dt><dd className="tabular-nums">{formatoSoles(turno.efectivo_esperado)}</dd></div>}
        <div className="flex items-baseline justify-between gap-3 font-semibold text-slate-950">
          <dt>Efectivo contado</dt><dd className="text-2xl tabular-nums">{formatoSoles(turno.efectivo_contado)}</dd>
        </div>
        {ve && <div className="flex justify-between gap-3 text-slate-600"><dt>Resultado</dt><dd><Diferencia valor={turno.diferencia} /></dd></div>}
      </dl>
      <div className="mt-6 grid gap-2 sm:grid-cols-2">
        <Boton icono={Printer} onClick={() => imprimirTurno(turno.id)} className="min-h-[52px] text-base">Imprimir cierre</Boton>
        <Boton variante="primario" onClick={onNuevo} disabled={abriendo} className="min-h-[52px] text-base">{abriendo ? 'Un momento…' : 'Abrir nuevo turno'}</Boton>
      </div>
    </section>
  );
};

const CajaIndex = () => {
  const [datos, setDatos] = useState(null);
  const [historial, setHistorial] = useState([]);
  const [cargandoHistorial, setCargandoHistorial] = useState(true);
  const [error, setError] = useState('');
  const [errorHistorial, setErrorHistorial] = useState('');
  const [actualizando, setActualizando] = useState(false);
  const [moviendo, setMoviendo] = useState(false);
  const [porCerrar, setPorCerrar] = useState(null);
  const [recienCerrado, setRecienCerrado] = useState(null);
  const [detalle, setDetalle] = useState(null);

  const cargarActual = useCallback(async () => {
    const r = await pedir('/api/caja/turno-actual');
    setError(r.ok ? '' : r.mensaje);
    if (r.ok) setDatos(r.data);
    return r.ok;
  }, []);

  const cargarHistorial = useCallback(async () => {
    const r = await pedir('/api/caja/turnos');
    setErrorHistorial(r.ok ? '' : r.mensaje);
    if (r.ok) setHistorial(r.data);
    setCargandoHistorial(false);
  }, []);

  const actualizar = useCallback(async () => {
    setActualizando(true);
    await Promise.all([cargarActual(), cargarHistorial()]);
    setActualizando(false);
  }, [cargarActual, cargarHistorial]);

  useEffect(() => { actualizar(); }, [actualizar]);

  const turno = datos?.turno ?? null;
  const administra = datos?.administra === true;
  const ponerTurno = (t) => { setDatos((d) => ({ ...d, turno: t })); cargarHistorial(); };

  const alCerrar = (cerrado) => {
    setPorCerrar(null);
    if (cerrado.es_mio) {
      setRecienCerrado(cerrado);
      setDatos((d) => ({ ...d, turno: null, cajas: undefined }));
    } else {
      toast(`Turno de ${cerrado.cajero ?? 'otra persona'} cerrado`);
      setDetalle(cerrado);
    }
    actualizar();
  };

  const abrirNuevo = async () => {
    setActualizando(true);
    const ok = await cargarActual();
    setActualizando(false);
    if (ok) setRecienCerrado(null);
  };

  return (
    <MainLayout>
      <Head title="Caja" />
      <div className="w-full space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-slate-950">Caja</h1>
          {administra && (
            <Link href="/cajas" className={claseBoton('borde')}><Settings2 className="h-[18px] w-[18px]" aria-hidden="true" /> Configurar cajas</Link>
          )}
        </div>

        <AvisoError onReintentar={actualizar}>{error}</AvisoError>

        {recienCerrado ? (
          <Entrada key="cerrado"><ResultadoCierre turno={recienCerrado} onNuevo={abrirNuevo} abriendo={actualizando} /></Entrada>
        ) : !datos ? (
          !error && (
            <div className="space-y-5 rounded-xl bg-white p-6 shadow-sm motion-safe:animate-pulse" role="status" aria-label="Cargando caja">
              <div className="h-7 w-52 rounded bg-slate-100" />
              <div className="h-20 rounded-lg bg-slate-100" />
              <div className="h-32 rounded-lg bg-slate-100" />
            </div>
          )
        ) : turno ? (
          <Entrada key={`turno-${turno.id}`}>
            <TurnoActual turno={turno} actualizando={actualizando} onActualizar={actualizar}
              onMover={() => setMoviendo(true)} onCerrar={() => setPorCerrar(turno)} />
          </Entrada>
        ) : (
          <Entrada key="apertura" className="flex flex-col justify-center py-2 sm:min-h-[60vh]">
            <AperturaCaja cajas={datos.cajas} onAbierto={(t) => { toast('Turno abierto'); ponerTurno(t); }} />
          </Entrada>
        )}

        <AvisoError onReintentar={actualizar}>{errorHistorial && !error ? errorHistorial : ''}</AvisoError>
        {!(errorHistorial && historial.length === 0) && (
          <HistorialTurnos turnos={historial} cargando={cargandoHistorial} administra={administra} onVer={setDetalle} onCerrar={setPorCerrar} />
        )}
      </div>

      <MovimientoModal isOpen={moviendo} onClose={() => setMoviendo(false)}
        onGuardado={(t) => {
          setMoviendo(false);
          toast('Movimiento registrado');
          ponerTurno(t);
        }} />

      <CierreModal isOpen={Boolean(porCerrar)} turno={porCerrar} denominaciones={datos?.denominaciones}
        onClose={() => setPorCerrar(null)} onCerrado={alCerrar} />

      <Modal isOpen={Boolean(detalle)} onClose={() => setDetalle(null)} title={detalle ? `Turno ${detalle.id}` : ''}>
        {detalle && (
          <div className="p-1">
            <DetalleTurno turno={detalle} />
            <div className="mt-6 flex flex-wrap justify-end gap-2 border-t border-slate-200 pt-4">
              {administra && detalle.estado === 'abierto' && !detalle.es_mio && (
                <Boton icono={LockKeyhole} onClick={() => { setPorCerrar(detalle); setDetalle(null); }}>Cerrar este turno</Boton>
              )}
              <Boton variante="primario" icono={Printer} onClick={() => imprimirTurno(detalle.id)}>Imprimir</Boton>
            </div>
          </div>
        )}
      </Modal>
    </MainLayout>
  );
};

export default CajaIndex;
