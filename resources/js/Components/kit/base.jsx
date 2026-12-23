// Kit de la interfaz: la única fuente de botones, campos, tarjetas, insignias y avisos.
import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Link } from '@inertiajs/react';
import { AlertCircle, CheckCircle2, Info, LoaderCircle, Search, TriangleAlert, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export const foco = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-marca-500 focus-visible:ring-offset-2';

// ---- Botones ----

const VARIANTES = {
  // Solo para vender y cobrar.
  cobrar: 'bg-acento-500 text-tinta-950 hover:bg-acento-400',
  primario: 'bg-marca-600 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.16),0_1px_2px_rgb(10_20_40/0.24)] hover:bg-marca-700',
  oscuro: 'bg-tinta-900 text-white hover:bg-tinta-700',
  borde: 'border border-slate-300 bg-white text-slate-800 shadow-[0_1px_2px_rgb(10_20_40/0.05)] hover:border-slate-400 hover:bg-slate-50',
  suave: 'text-slate-600 hover:bg-slate-100 hover:text-slate-950',
  peligro: 'bg-red-600 text-white shadow-[0_1px_2px_rgb(10_20_40/0.24)] hover:bg-red-700',
};
const TAMANOS = { sm: 'min-h-[36px] px-3 text-sm', md: 'min-h-[42px] px-4 text-[15px]', lg: 'min-h-[52px] px-6 text-base' };

export const claseBoton = (variante = 'borde', extra = '', tamano = 'md') => cn(
  'inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-control font-semibold',
  'transition-[background-color,border-color,color,transform] duration-150 ease-out motion-safe:active:scale-[0.98]',
  'disabled:pointer-events-none disabled:opacity-55',
  foco, VARIANTES[variante], TAMANOS[tamano], extra,
);

/** Botón. Con `href` es un enlace; `cargando` lo bloquea y muestra el progreso. */
export const Boton = React.forwardRef(({ variante = 'borde', tamano = 'md', icono: Icono, cargando = false, href, className, children, disabled, type = 'button', ...props }, ref) => {
  const contenido = (
    <>
      {cargando ? <LoaderCircle className="h-[18px] w-[18px] shrink-0 animate-spin" aria-hidden="true" /> : Icono && <Icono className="h-[18px] w-[18px] shrink-0" strokeWidth={2} aria-hidden="true" />}
      {children}
    </>
  );
  if (href) return <Link ref={ref} href={href} className={claseBoton(variante, className, tamano)} {...props}>{contenido}</Link>;
  return <button ref={ref} type={type} disabled={disabled || cargando} aria-busy={cargando || undefined} className={claseBoton(variante, className, tamano)} {...props}>{contenido}</button>;
});
Boton.displayName = 'Boton';

/** Acción de una fila o de una cabecera: solo ícono, siempre con nombre. `tono="peligro"` para eliminar. */
export const BotonIcono = React.forwardRef(({ icono: Icono, etiqueta, tono = 'normal', className, ...props }, ref) => (
  <button ref={ref} type="button" title={etiqueta} aria-label={etiqueta}
    className={cn('inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-control text-slate-500 transition-colors duration-150 disabled:pointer-events-none disabled:opacity-40',
      tono === 'peligro' ? 'hover:bg-red-50 hover:text-red-700' : 'hover:bg-marca-50 hover:text-marca-700', foco, className)}
    {...props}>
    <Icono className="h-[18px] w-[18px]" aria-hidden="true" />
  </button>
));
BotonIcono.displayName = 'BotonIcono';

/** Acciones de una fila de tabla, alineadas a la derecha. */
export const Acciones = ({ children }) => <div className="-mr-2 flex w-full items-center justify-end">{children}</div>;

// ---- Campos ----

export const claseInput = (error, extra = '') => cn(
  'mt-1.5 block h-[42px] w-full rounded-control border bg-white px-3 text-[15px] text-slate-950 placeholder:text-slate-500',
  'shadow-[0_1px_2px_rgb(10_20_40/0.04)] transition-[border-color,box-shadow] duration-150 ease-out focus:outline-none focus:ring-[3px]',
  'disabled:bg-slate-100 disabled:text-slate-500 disabled:shadow-none',
  error ? 'border-red-500 focus:border-red-500 focus:ring-red-500/20' : 'border-slate-300 hover:border-slate-400 focus:border-marca-500 focus:ring-marca-500/20',
  extra,
);

export const TextoError = ({ id, children }) => (children
  ? <p id={id} role="alert" className="mt-1.5 text-sm font-medium text-red-700">{children}</p>
  : null);

/** Etiqueta + control + ayuda o error. El control va como hijo. */
export const Campo = ({ etiqueta, ayuda, error, opcional = false, className, children }) => (
  <label className={cn('block min-w-0', className)}>
    <span className="text-sm font-medium text-slate-800">{etiqueta}{opcional && <span className="font-normal text-slate-500"> (opcional)</span>}</span>
    {children}
    {ayuda && !error && <p className="mt-1.5 text-sm text-slate-600">{ayuda}</p>}
    <TextoError>{error}</TextoError>
  </label>
);

export const Buscador = React.forwardRef(({ valor, onCambio, placeholder = 'Buscar', className, ...props }, ref) => (
  <div className={cn('relative w-full sm:w-80', className)}>
    <Search className="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-500" aria-hidden="true" />
    <input ref={ref} type="text" role="searchbox" value={valor} onChange={(e) => onCambio(e.target.value)} placeholder={placeholder} aria-label={placeholder}
      className={claseInput(false, cn('mt-0 pl-10', valor && 'pr-10'))} {...props} />
    {valor && (
      <button type="button" onClick={() => onCambio('')} aria-label="Borrar la búsqueda" className={cn('absolute right-1.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-950', foco)}>
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    )}
  </div>
));
Buscador.displayName = 'Buscador';

/** Lista desplegable. `opciones`: [{ valor, nombre }] o hijos <option>. */
export const Selector = ({ valor, onCambio, opciones, className, children, ...props }) => (
  <select value={valor} onChange={(e) => onCambio(e.target.value)} className={claseInput(false, cn('mt-0 w-auto cursor-pointer pr-9', className))} {...props}>
    {opciones ? opciones.map((o) => <option key={o.valor} value={o.valor}>{o.nombre}</option>) : children}
  </select>
);

/** Interruptor sí/no con su explicación al lado. */
export const Interruptor = ({ activo, onCambio, etiqueta, ayuda, disabled, className }) => (
  <label className={cn('flex cursor-pointer items-start gap-3', disabled && 'cursor-not-allowed opacity-60', className)}>
    <button type="button" role="switch" aria-checked={activo} aria-label={etiqueta} disabled={disabled} onClick={() => onCambio(!activo)}
      className={cn('relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-colors duration-200', activo ? 'bg-marca-600' : 'bg-slate-300', foco)}>
      <span className={cn('absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200 ease-salida', activo && 'translate-x-5')} />
    </button>
    <span className="min-w-0"><span className="block font-medium text-slate-900">{etiqueta}</span>{ayuda && <span className="block text-sm text-slate-600">{ayuda}</span>}</span>
  </label>
);

/** Pestañas o vistas excluyentes. `opciones`: [{ valor, nombre, cuenta }] */
export const Pestanas = ({ valor, onCambio, opciones, etiqueta, className }) => (
  <div role="tablist" aria-label={etiqueta} className={cn('sin-barra inline-flex max-w-full gap-1 overflow-x-auto rounded-xl bg-slate-200/70 p-1', className)}>
    {opciones.map((o) => (
      <button key={o.valor} type="button" role="tab" aria-selected={valor === o.valor} onClick={() => onCambio(o.valor)}
        className={cn('inline-flex min-h-[36px] shrink-0 items-center gap-2 rounded-lg px-3.5 text-sm font-semibold transition-[background-color,color,box-shadow] duration-150',
          valor === o.valor ? 'bg-white text-slate-950 shadow-[0_1px_3px_rgb(10_20_40/0.16)]' : 'text-slate-600 hover:text-slate-950', foco)}>
        {o.nombre}{o.cuenta != null && <span className={cn('tabular-nums', valor === o.valor ? 'text-marca-700' : 'text-slate-500')}>{o.cuenta}</span>}
      </button>
    ))}
  </div>
);

// ---- Superficies ----

export const claseTarjeta = 'rounded-tarjeta border border-slate-200/80 bg-white shadow-tarjeta';

/** Tarjeta con título y acciones opcionales. `sinRelleno` para tablas a todo el ancho. */
export const Tarjeta = ({ titulo, detalle, acciones, sinRelleno = false, className, children, ...props }) => (
  <section className={cn(claseTarjeta, 'min-w-0', className)} {...props}>
    {(titulo || acciones) && (
      <header className="flex flex-wrap items-center justify-between gap-3 px-5 pt-4">
        <div className="min-w-0">
          {titulo && <h2 className="text-[17px] font-semibold tracking-tight text-slate-950">{titulo}</h2>}
          {detalle && <p className="text-sm text-slate-600">{detalle}</p>}
        </div>
        {acciones && <div className="flex flex-wrap items-center gap-2">{acciones}</div>}
      </header>
    )}
    <div className={cn(!sinRelleno && 'p-5', !sinRelleno && (titulo || acciones) && 'pt-4', sinRelleno && (titulo || acciones) && 'pt-3')}>{children}</div>
  </section>
);

/** Franja de cifras. `cifras`: [{ nombre, valor, nota, tono }] */
export const Cifras = ({ cifras, className }) => (
  <dl className={cn(claseTarjeta, 'grid grid-cols-2 gap-px overflow-hidden bg-slate-200/80 lg:grid-flow-col lg:auto-cols-fr lg:grid-cols-none', className)}>
    {cifras.map(({ nombre, valor, nota, tono }) => (
      <div key={nombre} className="min-w-0 bg-white px-5 py-4 last:odd:col-span-2 lg:last:odd:col-span-1">
        <dt className="text-sm font-medium text-slate-600">{nombre}</dt>
        <dd className={cn('mt-1 break-words text-2xl font-bold tracking-tight', tono === 'alerta' ? 'text-red-700' : tono === 'marca' ? 'text-marca-700' : 'text-slate-950')}>{valor}</dd>
        {nota && <dd className="mt-0.5 text-sm text-slate-600">{nota}</dd>}
      </div>
    ))}
  </dl>
);

const TONOS = {
  neutro: 'bg-slate-100 text-slate-700', marca: 'bg-marca-50 text-marca-800', bien: 'bg-emerald-50 text-emerald-800',
  alerta: 'bg-amber-50 text-amber-900', mal: 'bg-red-50 text-red-800',
};
const PUNTOS = { neutro: 'bg-slate-400', marca: 'bg-marca-600', bien: 'bg-emerald-600', alerta: 'bg-amber-500', mal: 'bg-red-600' };

export const Insignia = ({ tono = 'neutro', punto = true, icono: Icono, className, children }) => (
  <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[13px] font-medium leading-none', TONOS[tono], className)}>
    {Icono ? <Icono className="h-3.5 w-3.5" aria-hidden="true" /> : punto && <span className={cn('h-1.5 w-1.5 rounded-full', PUNTOS[tono])} aria-hidden="true" />}
    {children}
  </span>
);

const AVISOS = { error: ['border-red-200 bg-red-50 text-red-900', AlertCircle], alerta: ['border-amber-200 bg-amber-50 text-amber-950', TriangleAlert], info: ['border-marca-200 bg-marca-50 text-marca-900', Info], bien: ['border-emerald-200 bg-emerald-50 text-emerald-900', CheckCircle2] };

export const Aviso = ({ tono = 'info', acciones, className, children }) => {
  if (!children) return null;
  const [estilo, Icono] = AVISOS[tono];
  return (
    <div role={tono === 'error' ? 'alert' : 'status'} className={cn('flex flex-wrap items-center gap-x-3 gap-y-2 rounded-tarjeta border px-4 py-3', estilo, className)}>
      <Icono className="h-5 w-5 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">{children}</div>
      {acciones}
    </div>
  );
};

export const AvisoError = ({ children, onReintentar, className }) => (
  <Aviso tono="error" className={className} acciones={onReintentar && <button type="button" onClick={onReintentar} className={cn('min-h-[36px] rounded-lg px-2 font-semibold underline', foco)}>Reintentar</button>}>{children}</Aviso>
);

/** Estado vacío: qué falta y cómo empezar. */
export const Vacio = ({ icono: Icono, dibujo, titulo, detalle, children, className }) => (
  <div className={cn('flex w-full flex-col items-center px-6 py-14 text-center', className)}>
    {dibujo ?? (Icono && <span className="grid h-16 w-16 place-items-center rounded-2xl bg-marca-50 text-marca-600"><Icono className="h-8 w-8" strokeWidth={1.75} aria-hidden="true" /></span>)}
    <p className="mt-4 text-[17px] font-semibold text-slate-950">{titulo}</p>
    {detalle && <p className="mt-1 max-w-md text-slate-600">{detalle}</p>}
    {children && <div className="mt-5 flex flex-wrap justify-center gap-2">{children}</div>}
  </div>
);

export const Esqueleto = ({ className }) => <div className={cn('rounded-lg bg-slate-200/70 motion-safe:animate-pulse', className)} aria-hidden="true" />;

/** Aparición corta de una sección; sin movimiento si el sistema lo pide. */
export const Entrada = ({ retraso = 0, className, children }) => {
  const quieto = useReducedMotion();
  return (
    <motion.div className={className} initial={quieto ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1], delay: retraso }}>
      {children}
    </motion.div>
  );
};
