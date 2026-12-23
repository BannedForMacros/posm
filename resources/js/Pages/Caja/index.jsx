// Caja: abrir turno, turno en curso (efectivo, cobros, ingresos y retiros), cierre e historial.
import React, { useCallback, useEffect, useState } from 'react';
import { router } from '@inertiajs/react';
import { CheckCircle2, LockKeyhole, Printer, Settings2 } from 'lucide-react';
import { AvisoError, Boton, Entrada, Esqueleto, Modal, Pagina, claseTarjeta, toast } from '@/Components/kit';
import { cn } from '@/lib/utils';
import { formatoSoles } from '@/Pages/Ventas/utils/venta';
import AperturaCaja from './components/AperturaCaja';
import CierreModal from './components/CierreModal';
import DetalleTurno from './components/DetalleTurno';
import EstadoCajas from './components/EstadoCajas';
import HistorialTurnos from './components/HistorialTurnos';
import MovimientoModal from './components/MovimientoModal';
import TurnoActual from './components/TurnoActual';
import { Diferencia } from './components/comunes';
import { imprimirTurno, pedir, tramo } from './utils/caja';

/** La barra superior muestra el turno: se entera al abrir o cerrar. */
const refrescarBarra = () => router.reload({ only: ['turnoActual'] });

const Cifra = ({ nombre, children }) => (
  <div className="min-w-0"><dt className="text-sm font-medium text-slate-600">{nombre}</dt><dd className="mt-1 text-2xl font-bold tabular-nums tracking-tight text-slate-950">{children}</dd></div>
);

const ResultadoCierre = ({ turno, onNuevo, abriendo }) => {
  const ve = !turno.a_ciegas && turno.diferencia !== null && turno.diferencia !== undefined;
  const n = turno.resumen?.ventas ?? 0;
  return (
    <section className={cn(claseTarjeta, 'grid gap-6 p-5 sm:p-7 xl:grid-cols-[minmax(0,1fr)_auto_auto] xl:items-center xl:gap-12')} aria-live="polite">
      <div className="flex min-w-0 items-start gap-4">
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-emerald-50 text-emerald-700"><CheckCircle2 className="h-7 w-7" aria-hidden="true" /></span>
        <div className="min-w-0">
          <h2 className="text-2xl font-bold tracking-tight text-slate-950">Turno cerrado</h2>
          <p className="mt-0.5 text-slate-600">{turno.caja?.nombre ? `${turno.caja.nombre}, turno ${turno.id}` : `Turno ${turno.id}`}. {tramo(turno.abierto_en, turno.cerrado_en)[1]}, {n} {n === 1 ? 'venta' : 'ventas'}.</p>
        </div>
      </div>
      <dl className="flex flex-wrap gap-x-10 gap-y-4 border-t border-slate-200 pt-5 xl:border-l xl:border-t-0 xl:pl-12 xl:pt-0">
        {ve && <Cifra nombre="Debía haber">{formatoSoles(turno.efectivo_esperado)}</Cifra>}
        <Cifra nombre="Contaste">{formatoSoles(turno.efectivo_contado)}</Cifra>
        {ve && <Cifra nombre="Resultado"><Diferencia valor={turno.diferencia} /></Cifra>}
      </dl>
      <div className="grid gap-2 sm:flex sm:flex-wrap xl:flex-col xl:items-stretch">
        <Boton variante="primario" tamano="lg" icono={Printer} onClick={() => imprimirTurno(turno.id)}>Imprimir cierre</Boton>
        <Boton tamano="lg" onClick={onNuevo} cargando={abriendo}>Abrir otro turno</Boton>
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
  const [detalle, setTurnoDetalle] = useState(null);
  const [viendo, setViendo] = useState(false); // aparte del turno: así la ventana no se vacía mientras se va
  const setDetalle = (t) => { setTurnoDetalle(t); setViendo(true); };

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
    refrescarBarra();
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
    <Pagina titulo="Caja" descripcion={turno || recienCerrado ? null : 'Abre tu turno contando el efectivo con el que empiezas.'}
      acciones={administra && <Boton href="/cajas" icono={Settings2}>Configurar cajas</Boton>}>
      <AvisoError onReintentar={actualizar}>{error}</AvisoError>

      {recienCerrado ? (
        <Entrada key="cerrado"><ResultadoCierre turno={recienCerrado} onNuevo={abrirNuevo} abriendo={actualizando} /></Entrada>
      ) : !datos ? (
        !error && (
          <div className="grid gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]" role="status" aria-label="Cargando caja">
            <Esqueleto className="h-80 rounded-tarjeta" /><Esqueleto className="h-80 rounded-tarjeta" />
          </div>
        )
      ) : turno ? (
        <Entrada key={`turno-${turno.id}`}>
          <TurnoActual turno={turno} actualizando={actualizando} onActualizar={actualizar}
            onMover={() => setMoviendo(true)} onCerrar={() => setPorCerrar(turno)} />
        </Entrada>
      ) : (
        <Entrada key="apertura" className={cn('grid items-start gap-5', datos.cajas?.length > 0 && 'lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]')}>
          <AperturaCaja amplio cajas={datos.cajas} onAbierto={(t) => { toast('Turno abierto'); ponerTurno(t); refrescarBarra(); }} />
          {datos.cajas?.length > 0 && <EstadoCajas cajas={datos.cajas} turnos={historial} administra={administra} onCerrar={setPorCerrar} />}
        </Entrada>
      )}

      <AvisoError onReintentar={actualizar}>{errorHistorial && !error ? errorHistorial : ''}</AvisoError>
      {!(errorHistorial && historial.length === 0) && (
        <HistorialTurnos turnos={historial} cargando={cargandoHistorial} administra={administra} onVer={setDetalle} onCerrar={setPorCerrar} />
      )}

      <MovimientoModal isOpen={moviendo} onClose={() => setMoviendo(false)}
        onGuardado={(t) => {
          setMoviendo(false);
          toast('Movimiento registrado');
          ponerTurno(t);
        }} />

      <CierreModal isOpen={Boolean(porCerrar)} turno={porCerrar} denominaciones={datos?.denominaciones}
        onClose={() => setPorCerrar(null)} onCerrado={alCerrar} />

      <Modal abierto={viendo} onCerrar={() => setViendo(false)} ancho="lg" titulo={detalle ? `Turno ${detalle.id}` : ''} detalle={detalle && `${detalle.caja?.nombre ?? 'Sin caja asignada'}, ${detalle.cajero ?? 'sin cajero'}`}
        pie={detalle && (
          <>
            {administra && detalle.estado === 'abierto' && !detalle.es_mio && (
              <Boton icono={LockKeyhole} onClick={() => { setPorCerrar(detalle); setViendo(false); }}>Cerrar este turno</Boton>
            )}
            <Boton variante="primario" icono={Printer} onClick={() => imprimirTurno(detalle.id)}>Imprimir</Boton>
          </>
        )}>
        {detalle && <DetalleTurno turno={detalle} />}
      </Modal>
    </Pagina>
  );
};

export default CajaIndex;
