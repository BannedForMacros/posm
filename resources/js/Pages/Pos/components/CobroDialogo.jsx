// Cobro: efectivo exacto por defecto, para que lo habitual sea F9 y Enter.
import React, { useRef, useState } from 'react';
import { Banknote, CreditCard, Landmark, LoaderCircle, Smartphone, TriangleAlert, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatoSoles, limpiarPrecio, resumenPagos } from '@/Pages/Ventas/utils/venta';
import { aplicarTecla, billetesRapidos, crearPago, elegirForma, quitarPago, vueltoAbsurdo } from '../utils/pos';
import Dialogo, { Boton, foco } from './Dialogo';
import TecladoNumerico, { sinRobarFoco } from './TecladoNumerico';

const ICONOS = { tarjeta: CreditCard, yape: Smartphone, plin: Smartphone, transferencia: Landmark };
const iconoDe = (f) => (f?.efectivo ? Banknote : ICONOS[String(f?.descripcion ?? '').toLowerCase()] ?? CreditCard);

/**
 * @param incierta  total de un intento que quedó sin respuesta y pudo registrarse, o null
 * @param onCobrar  (pagos) => Promise<string|null> mensaje de error, o null si se registró
 */
const CobroDialogo = ({ total, comprobante, formas, incierta, onCobrar, onCerrar }) => {
  const [pagos, setPagos] = useState(() => [crearPago((formas.find((f) => f.efectivo) ?? formas[0])?.id)]);
  const [activoId, setActivoId] = useState(pagos[0].id);
  const [reemplazar, setReemplazar] = useState(true);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const enCurso = useRef(false);
  const montoRef = useRef(null);
  const abiertoEn = useRef(performance.now());

  const forma = (id) => formas.find((f) => Number(f.id) === Number(id));
  const activo = pagos.find((p) => p.id === activoId) ?? pagos[0];
  const resumen = resumenPagos(pagos, total, formas);
  const otros = pagos.reduce((a, p) => a + (p.id === activo.id ? 0 : Number(p.monto) || 0), 0);
  const porCubrir = Math.max(0, Math.round((total - otros) * 100) / 100);
  const absurdo = vueltoAbsurdo(resumen.vuelto);
  const puede = !resumen.error && !absurdo && !enviando && formas.length > 0;

  const enfocarMonto = () => requestAnimationFrame(() => { montoRef.current?.focus(); montoRef.current?.select(); });
  const aplicar = (r) => {
    setPagos(r.pagos);
    setActivoId(r.activoId);
    setReemplazar(true);
    setError('');
    enfocarMonto();
  };
  const cambiarActivo = (cambios) => {
    setPagos((ps) => ps.map((p) => (p.id === activo.id ? { ...p, ...cambios } : p)));
    setError('');
  };
  const escribir = (valor) => {
    cambiarActivo({ monto: limpiarPrecio(valor) });
    setReemplazar(false);
  };

  const cobrar = async () => {
    if (enCurso.current || !puede) return;
    enCurso.current = true;
    setEnviando(true);
    setError('');
    const enviados = pagos.length === 1
      ? [{ ...pagos[0], monto: pagos[0].monto === '' ? total : Number(pagos[0].monto) }]
      : pagos.filter((p) => Number(p.monto) > 0).map((p) => ({ ...p, monto: Number(p.monto) }));
    const fallo = await onCobrar(enviados.map((p) => ({
      forma_pago_id: Number(p.forma_pago_id), monto: p.monto, referencia: p.referencia.trim() || null,
    })));
    enCurso.current = false;
    if (fallo !== null) {
      setError(fallo);
      setEnviando(false);
    }
  };

  const esEfectivo = forma(activo.forma_pago_id)?.efectivo;

  return (
    <Dialogo titulo={`Cobrar ${comprobante.toLowerCase()}`} onCerrar={onCerrar} bloqueado={enviando} ancho="sm:max-w-4xl" devolverFoco={false}>
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          e.stopPropagation();
          // El Enter que abrió este diálogo puede llegar hasta aquí: no cuenta como confirmación.
          if (performance.now() - abiertoEn.current > 150) cobrar();
        }}
        // Un Enter sostenido no debe emitir la venta.
        onKeyDown={(e) => { if (e.key === 'Enter' && e.repeat) e.preventDefault(); }}
        className="grid gap-4 p-4 md:grid-cols-[1fr_17rem] md:gap-6 md:p-5"
      >
        <div className="flex min-w-0 flex-col gap-4">
          <p className="flex items-baseline justify-between gap-3">
            <span className="text-lg font-semibold text-slate-700">Total</span>
            <span className="text-5xl font-extrabold tabular-nums tracking-tight text-slate-950">{formatoSoles(total)}</span>
          </p>

          <div className="grid grid-cols-[repeat(auto-fit,minmax(6.25rem,1fr))] gap-2" role="group" aria-label="Forma de pago">
            {formas.map((f) => {
              const Icono = iconoDe(f);
              const usada = pagos.some((p) => Number(p.forma_pago_id) === Number(f.id));
              return (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={usada}
                  disabled={enviando}
                  onMouseDown={sinRobarFoco}
                  onClick={() => aplicar(elegirForma(pagos, activo.id, f, resumen.falta))}
                  className={cn(
                    'flex h-16 flex-col items-center justify-center gap-1 rounded-xl border-2 text-[15px] font-semibold transition-[background-color,border-color,transform] duration-150 active:scale-[0.97]',
                    usada ? 'border-marca-600 bg-marca-600 text-white' : 'border-slate-300 bg-white text-slate-900 hover:border-slate-500', foco
                  )}
                >
                  <Icono className="h-5 w-5" /> {f.descripcion}
                </button>
              );
            })}
          </div>

          <div className="space-y-2">
            {pagos.map((p) => {
              const f = forma(p.forma_pago_id);
              const esActivo = p.id === activo.id;
              return (
                <div key={p.id} className="flex items-center gap-2">
                  <label className="flex min-w-0 flex-1 items-center gap-3">
                    <span className="w-28 shrink-0 text-base font-semibold text-slate-900">{pagos.length === 1 ? 'Recibido' : f?.descripcion}</span>
                    <input
                      ref={esActivo ? montoRef : undefined}
                      autoFocus={esActivo}
                      inputMode="none"
                      autoComplete="off"
                      readOnly={enviando}
                      aria-label={`Monto recibido en ${f?.descripcion ?? 'pago'}`}
                      value={p.monto}
                      placeholder={pagos.length === 1 ? total.toFixed(2) : '0.00'}
                      onFocus={(e) => { setActivoId(p.id); setReemplazar(true); e.target.select(); }}
                      onChange={(e) => escribir(e.target.value)}
                      className={cn(
                        'h-14 w-full min-w-0 rounded-xl border-2 px-3 text-right text-2xl font-bold tabular-nums text-slate-950 placeholder:text-slate-500 focus:outline-none focus:ring-0',
                        esActivo ? 'border-marca-600 focus:border-marca-600' : 'border-slate-300'
                      )}
                    />
                  </label>
                  {pagos.length > 1 && (
                    <button type="button" aria-label={`Quitar pago en ${f?.descripcion}`} disabled={enviando} onMouseDown={sinRobarFoco}
                      onClick={() => { const quedan = quitarPago(pagos, p.id); aplicar({ pagos: quedan, activoId: quedan[0].id }); }}
                      className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-red-700', foco)}>
                      <X className="h-5 w-5" />
                    </button>
                  )}
                </div>
              );
            })}

            {esEfectivo ? (
              <div className="flex flex-wrap gap-2" role="group" aria-label="Montos rápidos">
                {billetesRapidos(porCubrir).map((v, i) => (
                  <button key={v} type="button" disabled={enviando} onMouseDown={sinRobarFoco}
                    onClick={() => { cambiarActivo({ monto: i === 0 && pagos.length === 1 ? '' : v.toFixed(2) }); setReemplazar(true); enfocarMonto(); }}
                    className={cn('h-12 min-w-14 flex-1 whitespace-nowrap rounded-xl border border-slate-300 bg-white px-1 text-[15px] sm:px-3 sm:text-base font-semibold tabular-nums text-slate-900 transition-[background-color,transform] duration-150 hover:bg-slate-100 active:scale-[0.97]', foco)}>
                    {i === 0 ? 'Exacto' : `S/ ${v}`}
                  </button>
                ))}
              </div>
            ) : (
              <input
                type="text"
                maxLength={50}
                autoComplete="off"
                readOnly={enviando}
                aria-label="Número de operación (opcional)"
                placeholder="N.º de operación (opcional)"
                value={activo.referencia}
                onChange={(e) => cambiarActivo({ referencia: e.target.value })}
                className="h-12 w-full rounded-xl border border-slate-300 px-3 text-base text-slate-950 placeholder:text-slate-500 focus:border-marca-600 focus:outline-none focus:ring-2 focus:ring-marca-600/30"
              />
            )}
          </div>
        </div>

        <TecladoNumerico className="hidden self-start sm:grid" onTecla={(t) => { if (!enviando) escribir(aplicarTecla(activo.monto, t, reemplazar)); }} />
        <TecladoNumerico className="sm:hidden [&>button]:h-12" onTecla={(t) => { if (!enviando) escribir(aplicarTecla(activo.monto, t, reemplazar)); }} />

        <div className="space-y-3 md:col-span-2">
          <p
            aria-live="polite"
            className={cn('flex min-h-[4.5rem] items-center justify-between gap-3 rounded-xl px-4',
              resumen.falta > 0 || resumen.error || absurdo ? 'bg-red-50 text-red-800' : resumen.vuelto > 0 ? 'bg-green-50 text-green-800' : 'bg-slate-100 text-slate-700')}
          >
            {resumen.falta > 0 ? (
              <><span className="text-lg font-semibold">Falta</span><span className="text-4xl font-extrabold tabular-nums">{formatoSoles(resumen.falta)}</span></>
            ) : resumen.error ? <span className="text-base font-medium">{resumen.error}</span>
              : absurdo ? <span className="text-base font-medium">El vuelto sería {formatoSoles(resumen.vuelto)}. Revisa el monto recibido.</span>
                : <><span className="text-lg font-semibold">Vuelto</span><span className={cn('font-extrabold tabular-nums tracking-tight', resumen.vuelto > 0 ? 'text-5xl' : 'text-3xl')}>{formatoSoles(resumen.vuelto)}</span></>}
          </p>

          <>
              {incierta && !enviando && (
                <p role="alert" className="flex items-start gap-2 rounded-xl border border-amber-500 bg-amber-50 p-4 text-base text-amber-950">
                  <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
                  <span><strong>No hubo respuesta del servidor.</strong> Vuelve a confirmar cuando regrese la conexión: si la venta ya se registró, no se duplica.</span>
                </p>
              )}
              {error && <p role="alert" className="text-base font-medium text-red-700">{error}</p>}
              <Boton type="submit" disabled={!puede} className="h-16 w-full text-xl font-bold">
                {enviando ? <><LoaderCircle className="h-6 w-6 motion-safe:animate-spin" /> Registrando…</> : <>{incierta ? 'Reintentar' : 'Confirmar venta'}
                  <kbd className="hidden rounded-md border border-current px-1.5 py-0.5 font-sans text-sm font-medium lg:inline">Enter</kbd></>}
              </Boton>
          </>
        </div>
      </form>
    </Dialogo>
  );
};

export default CobroDialogo;
