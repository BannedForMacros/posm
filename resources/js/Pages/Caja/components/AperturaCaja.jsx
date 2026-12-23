// Apertura de turno (la usan Caja, el POS y "Nueva venta"). El monto es obligatorio: vacío no es cero.
import React, { useEffect, useRef, useState } from 'react';
import { Check, Lock, LockKeyhole, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { claseTarjeta, foco } from '@/Components/kit/base';
import { formatoSoles } from '@/Pages/Ventas/utils/venta';
import { conMouse, cuando, escribirMonto, leerMonto, pedir } from '../utils/caja';
import { AvisoError, Boton, InputMonto, TextoError } from './comunes';

const FALTA_MONTO = 'Escribe con cuánto efectivo empiezas; si no hay, pon 0';

const unicaLibre = (lista) => {
  const libres = lista.filter((c) => !c.ocupada_por);
  return libres.length === 1 ? libres[0].id : null;
};

/** Montos de un toque: el del cierre anterior, el fondo sugerido y cero, sin repetir. */
const sugerencias = (caja) => {
  const opciones = [];
  const agregar = (monto, texto) => {
    if (monto === null || monto === undefined || opciones.some((o) => o.monto === Number(monto))) return;
    opciones.push({ monto: Number(monto), texto });
  };
  agregar(caja?.ultimo_cierre?.contado, 'Lo que dejó el turno anterior');
  agregar(caja?.fondo_sugerido, 'Fondo sugerido');
  agregar(0, 'Empiezo sin efectivo');
  return opciones;
};

/**
 * @param amplio ocupa todo su contenedor (pantalla Caja, que muestra al lado el estado de cada caja);
 *   sin él, es la tarjeta centrada del punto de venta.
 */
const AperturaCaja = ({ cajas, onAbierto, compacto = false, amplio = false }) => {
  const [lista, setLista] = useState(cajas ?? null);
  const [elegida, setElegida] = useState(() => unicaLibre(cajas ?? []));
  const [monto, setMonto] = useState('');
  const [errores, setErrores] = useState({});
  const [guardando, setGuardando] = useState(false);
  const [actualizando, setActualizando] = useState(false);
  const inputRef = useRef(null);
  const enviando = useRef(false);

  const mostrar = (nuevas) => {
    setLista(nuevas);
    setElegida((id) => (nuevas.some((c) => c.id === id && !c.ocupada_por) ? id : unicaLibre(nuevas)));
  };

  const actualizar = async () => {
    setActualizando(true);
    const r = await pedir('/api/caja/turno-actual');
    setActualizando(false);
    if (!r.ok) return setErrores((e) => ({ ...e, general: r.mensaje }));
    setErrores((e) => ({ ...e, general: undefined }));
    // Ya lo abrió en otra pestaña o en otro equipo.
    if (r.data.turno) return onAbierto(r.data.turno);
    return mostrar(r.data.cajas ?? []);
  };

  useEffect(() => {
    if (cajas) mostrar(cajas);
    else actualizar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cajas]);

  useEffect(() => {
    if (elegida && conMouse()) inputRef.current?.focus();
  }, [elegida]);

  const caja = lista?.find((c) => c.id === elegida) ?? null;
  const valor = leerMonto(monto);

  const elegir = (id) => {
    if (id === elegida) return;
    setElegida(id);
    setMonto(''); // lo que dejó una caja no vale para otra
    setErrores({});
  };

  const abrir = async () => {
    if (enviando.current) return;
    const faltan = {};
    if (!caja) faltan.caja_id = 'Elige la caja que vas a abrir.';
    if (valor === null) faltan.monto_apertura = FALTA_MONTO;
    if (Object.keys(faltan).length) {
      setErrores(faltan);
      if (caja) inputRef.current?.focus();
      return;
    }
    enviando.current = true;
    setGuardando(true);
    setErrores({});
    const r = await pedir('/api/caja/abrir', { metodo: 'POST', cuerpo: { caja_id: caja.id, monto_apertura: valor } });
    enviando.current = false;
    setGuardando(false);
    if (r.ok) {
      onAbierto(r.data.turno);
      return;
    }
    const { caja_id, monto_apertura } = r.errores;
    setErrores(caja_id || monto_apertura ? { caja_id, monto_apertura } : { general: r.mensaje });
    if (caja_id) actualizar(); // otra persona la abrió mientras tanto
  };

  const marco = cn(claseTarjeta, 'w-full', !amplio && 'mx-auto max-w-xl', compacto ? 'p-4 sm:p-5' : 'p-5 sm:p-7');

  if (!lista) {
    return (
      <div className={marco}>
        {errores.general
          ? <AvisoError onReintentar={actualizar}>{errores.general}</AvisoError>
          : (
            <div className="space-y-4 motion-safe:animate-pulse" role="status" aria-label="Cargando cajas">
              <div className="h-7 w-48 rounded-lg bg-slate-200/70" />
              <div className="h-16 rounded-lg bg-slate-200/70" />
              <div className="h-12 rounded-lg bg-slate-200/70" />
            </div>
          )}
      </div>
    );
  }

  const hayLibres = lista.some((c) => !c.ocupada_por);
  const unaSola = lista.length === 1 && hayLibres;

  return (
    <section className={marco} aria-label="Abrir turno de caja">
      {!hayLibres && <span className="mb-4 grid h-12 w-12 place-items-center rounded-xl bg-slate-100 text-slate-600"><LockKeyhole className="h-6 w-6" aria-hidden="true" /></span>}
      <h2 className={cn('font-bold tracking-tight text-slate-950', compacto ? 'text-xl' : 'text-2xl')}>
        {!hayLibres ? (lista.length ? 'No hay cajas libres' : 'No hay cajas activas') : unaSola ? `Abre ${lista[0].nombre}` : 'Abre tu turno'}
      </h2>
      <p className="mt-1 max-w-prose text-base text-slate-600">
        {hayLibres
          ? 'Cuenta el efectivo que hay en la caja antes de empezar a vender.'
          : lista.length === 0
            ? 'Pide a quien administra que active una caja.'
            : amplio ? 'Alguien más está vendiendo en cada caja. Cuando se cierre un turno podrás abrir el tuyo.' : 'Para empezar, primero debe cerrarse uno de estos turnos.'}
      </p>

      <AvisoError className="mt-4">{errores.general}</AvisoError>

      {!unaSola && lista.length > 0 && (hayLibres || !amplio) && (
        <div className="mt-6" role="radiogroup" aria-label="Caja">
          {hayLibres && <p className="mb-2 text-sm font-medium text-slate-800">¿Qué caja vas a usar?</p>}
          <div className="grid gap-2 sm:grid-cols-2">
            {lista.map((c) => {
              const activa = c.id === elegida;
              return (
                <button
                  key={c.id}
                  type="button"
                  role="radio"
                  aria-checked={activa}
                  disabled={Boolean(c.ocupada_por)}
                  onClick={() => elegir(c.id)}
                  className={cn(
                    'flex min-h-[60px] items-center justify-between gap-3 rounded-control border px-4 py-2.5 text-left transition-colors duration-150', foco,
                    c.ocupada_por ? 'cursor-not-allowed border-slate-200 bg-slate-50'
                      : activa ? 'border-marca-600 bg-marca-50 ring-1 ring-inset ring-marca-600' : 'border-slate-300 hover:border-slate-400 hover:bg-slate-50',
                  )}
                >
                  <span className="min-w-0">
                    <span className={cn('block break-words text-base font-semibold', c.ocupada_por ? 'text-slate-600' : 'text-slate-950')}>{c.nombre}</span>
                    {c.ocupada_por && <span className="block text-[15px] text-slate-600">La tiene {c.ocupada_por} desde {cuando(c.ocupada_desde)}</span>}
                  </span>
                  {c.ocupada_por
                    ? <Lock className="h-[18px] w-[18px] shrink-0 text-slate-500" aria-hidden="true" />
                    : activa && <Check className="h-5 w-5 shrink-0 text-marca-600" aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
      <TextoError>{errores.caja_id}</TextoError>

      {hayLibres && (
        <>
          <div className="mt-6">
            <label className="block">
              <span className="text-sm font-medium text-slate-800">¿Con cuánto efectivo empiezas?</span>
              <InputMonto
                ref={inputRef}
                grande
                valor={monto}
                error={errores.monto_apertura}
                aria-describedby={errores.monto_apertura ? 'apertura-error' : undefined}
                onCambio={(v) => { setMonto(v); setErrores((e) => ({ ...e, monto_apertura: undefined })); }}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter') return;
                  e.preventDefault();
                  e.stopPropagation();
                  abrir();
                }}
              />
            </label>
            <TextoError id="apertura-error">{errores.monto_apertura}</TextoError>
          </div>

          {caja && (
            <div className="mt-4">
              {caja.ultimo_cierre && !amplio && (
                <p className="mb-2 text-[15px] text-slate-600">
                  El turno anterior cerró con <strong className="font-semibold tabular-nums text-slate-950">{formatoSoles(caja.ultimo_cierre.contado)}</strong>
                  {caja.ultimo_cierre.cajero && ` (${caja.ultimo_cierre.cajero}, ${cuando(caja.ultimo_cierre.cerrado_en)})`}.
                </p>
              )}
              <div className="grid gap-2 sm:grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))]">
                {sugerencias(caja).map((s) => (
                  <button
                    key={s.monto}
                    type="button"
                    aria-pressed={valor === s.monto}
                    onClick={() => { setMonto(escribirMonto(s.monto)); setErrores({}); }}
                    className={cn(
                      'flex min-h-[52px] items-center justify-between gap-3 rounded-control border px-3.5 py-2 text-left transition-colors duration-150 sm:flex-col sm:items-start sm:justify-start sm:gap-0', foco,
                      valor === s.monto ? 'border-marca-600 bg-marca-50 ring-1 ring-inset ring-marca-600' : 'border-slate-300 hover:bg-slate-50',
                    )}
                  >
                    <span className="text-base font-semibold tabular-nums text-slate-950">{formatoSoles(s.monto)}</span>
                    <span className="text-right text-sm leading-snug text-slate-600 sm:text-left">{s.texto}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <Boton variante="primario" tamano="lg" onClick={abrir} cargando={guardando} className="mt-6 w-full">
            {guardando ? 'Abriendo…' : valor === null ? 'Abrir turno' : `Abrir turno con ${formatoSoles(valor)}`}
          </Boton>
        </>
      )}

      {!hayLibres && (
        <Boton icono={RefreshCw} onClick={actualizar} cargando={actualizando} className={cn('mt-6', amplio ? 'w-full sm:w-auto' : 'w-full')}>
          {actualizando ? 'Revisando…' : 'Volver a revisar'}
        </Boton>
      )}
    </section>
  );
};

export default AperturaCaja;
