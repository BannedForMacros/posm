// Ventas en espera y cotizaciones abiertas, de todas las cajas.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Clock, FileText, LoaderCircle, Printer, RefreshCw, Search, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatoFecha } from '@/Pages/Ventas/utils/fecha';
import { formatoSoles } from '@/Pages/Ventas/utils/venta';
import { COTIZACION, ESPERA, nombreGuardada } from '../utils/guardadas';
import { descartarGuardada, listarGuardadas } from '../utils/registrarVenta';
import { abrirCotizacion } from '../utils/imprimir';
import Dialogo, { Boton, foco } from './Dialogo';

const TABS = [{ tipo: ESPERA, texto: 'En espera' }, { tipo: COTIZACION, texto: 'Cotizaciones' }];
const plano = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const haceCuanto = (iso) => {
  const minutos = Math.floor((Date.now() - new Date(iso)) / 60000);
  if (!(minutos >= 1)) return 'hace un momento';
  if (minutos < 60) return `hace ${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `hace ${horas} h`;
  const dias = Math.floor(horas / 24);
  return dias === 1 ? 'ayer' : `hace ${dias} días`;
};

const Fila = ({ g, enCaja, abriendo, bloqueada, onAbrir, onDescartar, onCancelar }) => {
  const [confirma, setConfirma] = useState(false);
  const icono = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-600 transition-colors duration-150 hover:bg-slate-100 disabled:opacity-40';

  if (confirma) {
    return (
      <li className="flex min-h-[4.5rem] flex-wrap items-center gap-2 border-b border-slate-200 bg-red-50 px-4 py-2">
        <p className="min-w-0 flex-1 text-base font-medium text-slate-950">¿Descartar {nombreGuardada(g)}?</p>
        <Boton variante="secundario" autoFocus onClick={() => { setConfirma(false); onCancelar(); }}>No</Boton>
        <Boton onClick={() => onDescartar(g)} disabled={bloqueada} className="bg-red-700 hover:bg-red-800">Descartar</Boton>
      </li>
    );
  }
  return (
    <li className="flex items-center gap-1 border-b border-slate-200 pr-2">
      <button type="button" onClick={() => onAbrir(g)} disabled={enCaja || bloqueada}
        className="flex min-h-[4.5rem] min-w-0 flex-1 items-center gap-3 py-2 pl-4 pr-2 text-left transition-colors duration-150 enabled:hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-marca-600">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-base font-semibold text-slate-950">{nombreGuardada(g)}</span>
          <span className="block truncate text-[15px] text-slate-600">
            {enCaja ? 'La tienes abierta en esta caja' : `${g.items} ${g.items === 1 ? 'producto' : 'productos'}, ${g.usuario ?? 'sin cajero'}, ${haceCuanto(g.creada_en)}`}
          </span>
          {g.vence && (
            <span className={cn('block text-[15px] tabular-nums', g.vencida ? 'font-semibold text-amber-700' : 'text-slate-600')}>
              {g.vencida ? 'Venció' : 'Vence'} el {formatoFecha(g.vence)}
            </span>
          )}
        </span>
        {abriendo ? <LoaderCircle className="h-6 w-6 text-marca-600 motion-safe:animate-spin" aria-label="Abriendo" />
          : <span className="whitespace-nowrap text-lg font-bold tabular-nums text-slate-950">{formatoSoles(g.total)}</span>}
      </button>
      {g.tipo === COTIZACION && (
        <button type="button" onClick={() => abrirCotizacion(g.id)} aria-label={`Imprimir ${nombreGuardada(g)}`} className={cn(icono, foco)}>
          <Printer className="h-5 w-5" />
        </button>
      )}
      <button type="button" onClick={() => setConfirma(true)} disabled={enCaja || bloqueada} aria-label={`Descartar ${nombreGuardada(g)}`} className={cn(icono, 'hover:text-red-700', foco)}>
        <Trash2 className="h-5 w-5" />
      </button>
    </li>
  );
};

/**
 * @param abiertaId  la que está en el carrito
 * @param onAbrir    (guardada) => Promise<string|null> mensaje de error, o null si se abrió
 * @param onCambio   se descartó alguna
 */
const GuardadasDialogo = ({ abiertaId, onAbrir, onCambio, onCerrar }) => {
  const [tipo, setTipo] = useState(ESPERA);
  const [listas, setListas] = useState({});
  const [falla, setFalla] = useState(false);
  const [texto, setTexto] = useState('');
  const [ocupada, setOcupada] = useState(null);
  const [error, setError] = useState('');
  const panel = useRef(null);
  const vivo = useRef(true);
  useEffect(() => { vivo.current = true; return () => { vivo.current = false; }; }, []);

  const cargar = useCallback(async (t) => {
    setFalla(false);
    try {
      const lista = await listarGuardadas(t);
      if (vivo.current) setListas((l) => ({ ...l, [t]: lista }));
    } catch {
      if (vivo.current) setFalla(true);
    }
  }, []);
  useEffect(() => { cargar(tipo); }, [tipo, cargar]);

  // El botón que tenía el foco desaparece con su fila: sin esto, Escape dejaría de cerrar.
  const recuperarFoco = () => panel.current?.focus({ preventScroll: true });
  const hacer = async (g, tarea) => {
    setOcupada(g.id);
    setError('');
    const fallo = await tarea();
    if (!vivo.current) return;
    setOcupada(null);
    if (fallo) setError(fallo);
    recuperarFoco();
    cargar(g.tipo);
  };
  const abrir = (g) => hacer(g, () => onAbrir(g));
  const descartar = (g) => hacer(g, async () => {
    const r = await descartarGuardada(g.id);
    onCambio();
    // Si ya no existe, otra caja se adelantó: el resultado es el mismo.
    return ['ok', 'no_existe'].includes(r.estado) ? null : r.mensaje;
  });

  const lista = listas[tipo];
  const palabras = plano(texto).split(/\s+/).filter(Boolean);
  const visibles = lista?.filter((g) => palabras.every((p) => plano(`${nombreGuardada(g)} ${g.usuario} ${Number(g.total).toFixed(2)}`).includes(p)));
  const vacio = tipo === ESPERA
    ? { Icono: Clock, titulo: 'No hay ventas en espera', detalle: 'Cuando un cliente se detenga a mitad de la compra, pon su venta en espera y atiende al siguiente.' }
    : { Icono: FileText, titulo: 'No hay cotizaciones abiertas', detalle: 'Agrega los productos y usa «Guardar como cotización» en las opciones de la venta.' };

  return (
    <Dialogo titulo="Ventas guardadas" onCerrar={onCerrar} ancho="sm:max-w-2xl" devolverFoco={false}>
      <div ref={panel} tabIndex={-1} className="flex h-[36rem] max-h-[calc(96dvh-4rem)] flex-col outline-none">
        <div className="shrink-0 space-y-3 border-b border-slate-200 p-4">
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-200 p-1" role="tablist" aria-label="Tipo">
            {TABS.map((t) => (
              <button key={t.tipo} type="button" role="tab" aria-selected={tipo === t.tipo}
                onClick={() => { setTipo(t.tipo); setError(''); }}
                className={cn('h-11 rounded-lg text-[15px] font-semibold transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-marca-600',
                  tipo === t.tipo ? 'bg-white text-slate-950 shadow-[0_1px_3px_rgb(15_24_48/0.18)]' : 'text-slate-700 hover:text-slate-950')}>
                {t.texto}{listas[t.tipo]?.length > 0 && ` (${listas[t.tipo].length})`}
              </button>
            ))}
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" />
            <input type="text" autoComplete="off" value={texto} onChange={(e) => setTexto(e.target.value)}
              aria-label="Buscar" placeholder={tipo === ESPERA ? 'Busca por nombre, cajero o total' : 'Busca por número, cliente o total'}
              className="h-12 w-full rounded-xl border border-slate-300 pl-11 pr-3 text-base text-slate-950 placeholder:text-slate-500 focus:border-marca-600 focus:outline-none focus:ring-2 focus:ring-marca-600/30" />
          </div>
          {error && <p role="alert" className="text-[15px] font-medium text-red-700">{error}</p>}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {lista ? (visibles.length ? (
            <ul>
              {visibles.map((g) => (
                <Fila key={g.id} g={g} enCaja={g.id === abiertaId} abriendo={ocupada === g.id} bloqueada={ocupada !== null} onAbrir={abrir} onDescartar={descartar} onCancelar={recuperarFoco} />
              ))}
            </ul>
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
              {!texto && <vacio.Icono className="h-10 w-10 text-slate-400" strokeWidth={1.5} />}
              <p className="text-lg font-semibold text-slate-950">{texto ? `Nada coincide con “${texto}”` : vacio.titulo}</p>
              {!texto && <p className="max-w-sm text-[15px] text-slate-600">{vacio.detalle}</p>}
            </div>
          )) : falla ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
              <p className="text-lg font-semibold text-slate-950">No se pudo cargar la lista</p>
              <Boton onClick={() => cargar(tipo)}><RefreshCw className="h-5 w-5" /> Reintentar</Boton>
            </div>
          ) : (
            <div aria-busy="true" aria-label="Cargando">
              {[0, 1, 2, 3].map((i) => <div key={i} className="mx-4 my-3 h-12 rounded-lg bg-slate-200 motion-safe:animate-pulse" />)}
            </div>
          )}
        </div>
      </div>
    </Dialogo>
  );
};

export default GuardadasDialogo;
