// Crear o editar una promoción. Cada tipo se explica con un ejemplo que cambia al escribir.
import React, { useEffect, useRef, useState } from 'react';
import { AvisoError, Boton, Campo, Modal, TextoError, claseInput, foco } from '@/Components/kit';
import { cn } from '@/lib/utils';
import { InputMonto } from '@/Pages/Caja/components/comunes';
import { pedir } from '@/Pages/Caja/utils/caja';
import { limpiarCantidad, limpiarPrecio } from '@/Pages/Ventas/utils/venta';
import { DIAS, PRECIO_EJEMPLO, TIPOS, ejemplo, regla, textoDias } from '../utils/promocion';
import BuscadorArticulo from './BuscadorArticulo';
import Etiqueta from './Etiqueta';

const TODOS = DIAS.map((d) => d.n);
const texto = (n) => (n === null || n === undefined ? '' : String(Number(n)));

const nueva = (hoy) => ({
  nombre: '', tipo: 'porcentaje', valor: '', lleva: '3', paga: '2', desde: '', alcance: 'articulo', articulo: null, codfamilia: '',
  inicia: hoy, termina: '', dias: TODOS, activa: true,
});
const valoresDe = (p) => ({
  nombre: p.nombre, tipo: p.tipo, valor: texto(p.valor), lleva: texto(p.lleva ?? 3), paga: texto(p.paga ?? 2), desde: texto(p.desde),
  alcance: p.alcance, articulo: p.articulo, codfamilia: p.codfamilia ?? '', inicia: p.inicia, termina: p.termina ?? '',
  dias: p.dias?.length ? p.dias : TODOS, activa: p.activa,
});

const InputPorcentaje = ({ valor, onCambio, error, ...props }) => (
  <span className="relative mt-1.5 block">
    <input type="text" inputMode="decimal" autoComplete="off" value={valor} aria-invalid={Boolean(error)}
      className={claseInput(error, 'mt-0 pl-4 pr-11 text-right tabular-nums')} onChange={(e) => onCambio(limpiarPrecio(e.target.value))} {...props} />
    <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-base text-slate-500" aria-hidden="true">%</span>
  </span>
);

const Opcion = ({ activa, onElegir, titulo, children }) => (
  <button type="button" role="radio" aria-checked={activa} onClick={onElegir}
    className={cn('min-h-[42px] rounded-control border px-3.5 py-2 text-left transition-colors duration-150', foco,
      activa ? 'border-marca-600 bg-marca-50' : 'border-slate-300 hover:bg-slate-50')}>
    <span className={cn('block font-semibold', activa ? 'text-marca-900' : 'text-slate-950')}>{titulo}</span>
    {children && <span className="mt-0.5 block text-sm text-slate-600">{children}</span>}
  </button>
);

const Seccion = ({ titulo, children }) => (
  <section className="border-t border-slate-200 pt-5 first:border-t-0 first:pt-0">
    <h3 className="mb-2.5 font-semibold text-slate-950">{titulo}</h3>
    {children}
  </section>
);

const PromocionForm = ({ isOpen, promocion, familias, hoy, onClose, onGuardada }) => {
  const [v, setV] = useState(() => nueva(hoy));
  const [errores, setErrores] = useState({});
  const [guardando, setGuardando] = useState(false);
  const enviando = useRef(false);
  const formRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    setV(promocion ? valoresDe(promocion) : nueva(hoy));
    setErrores({});
  }, [isOpen, promocion, hoy]);

  const poner = (campo) => (valor) => {
    setV((p) => ({ ...p, [campo]: valor }));
    setErrores((p) => ({ ...p, [campo]: undefined, general: undefined }));
  };
  const ponerTipo = (tipo) => {
    // 20 % no puede quedar como S/ 20 al cambiar a precio especial, ni al revés.
    setV((p) => ({ ...p, tipo, valor: (tipo === 'precio') === (p.tipo === 'precio') ? p.valor : '', alcance: tipo === 'precio' && p.alcance === 'todo' ? 'articulo' : p.alcance }));
    setErrores({});
  };

  const muestra = ejemplo(v, v.alcance === 'articulo' ? v.articulo?.precio : null);
  const conPrecioReal = v.alcance === 'articulo' && v.articulo?.precio > 0;
  const sugerido = muestra ? regla({ ...v, valor: Number(v.valor), desde: Number(v.desde) }) : '';

  const revisar = () => {
    const e = {};
    const valor = Number(v.valor);
    if (!v.nombre.trim() && !sugerido) e.nombre = 'Ponle un nombre a la promoción.';
    else if (v.nombre.trim() && v.nombre.trim().length < 3) e.nombre = 'Escribe un nombre más claro.';
    if (v.tipo === 'precio' && !(valor > 0)) e.valor = 'Escribe el precio de la promoción.';
    if (['porcentaje', 'por_cantidad'].includes(v.tipo) && !(valor > 0 && valor <= 100)) e.valor = 'Escribe un descuento entre 0 y 100\u00a0%.';
    if (v.tipo === 'por_cantidad' && !(Number(v.desde) > 0)) e.desde = 'Escribe desde qué cantidad aplica.';
    if (v.tipo === 'lleva_paga') {
      if (!(Number(v.lleva) >= 2)) e.lleva = 'De 2 en adelante.';
      if (!(Number(v.paga) >= 1)) e.paga = 'De 1 en adelante.';
      else if (!e.lleva && Number(v.paga) >= Number(v.lleva)) e.paga = 'Tiene que pagar menos de las que lleva.';
    }
    if (v.alcance === 'articulo' && !v.articulo) e.codarticulo = 'Elige el artículo.';
    if (v.alcance === 'familia' && !v.codfamilia) e.codfamilia = 'Elige la familia.';
    if (!v.inicia) e.inicia = 'Elige la fecha de inicio.';
    if (v.termina && v.inicia && v.termina < v.inicia) e.termina = 'Debe terminar el mismo día o después.';
    if (!v.dias.length) e.dias = 'Elige al menos un día.';
    return e;
  };

  const mostrarErrores = (e) => {
    setErrores(e);
    requestAnimationFrame(() => formRef.current?.querySelector('[aria-invalid="true"], [role="alert"]')?.scrollIntoView({ block: 'center', behavior: 'smooth' }));
  };

  const guardar = async (ev) => {
    ev?.preventDefault();
    if (enviando.current) return;
    const locales = revisar();
    if (Object.keys(locales).length) {
      mostrarErrores(locales);
      return;
    }
    enviando.current = true;
    setGuardando(true);
    const r = await pedir(promocion ? `/api/promociones/${promocion.id}` : '/api/promociones', {
      metodo: promocion ? 'PUT' : 'POST',
      cuerpo: {
        nombre: (v.nombre.trim() || sugerido).slice(0, 60), tipo: v.tipo, alcance: v.alcance, inicia: v.inicia, termina: v.termina || null,
        valor: v.tipo === 'lleva_paga' ? null : Number(v.valor),
        lleva: v.tipo === 'lleva_paga' ? Number(v.lleva) : null, paga: v.tipo === 'lleva_paga' ? Number(v.paga) : null,
        desde: v.tipo === 'por_cantidad' ? Number(v.desde) : null,
        codarticulo: v.alcance === 'articulo' ? v.articulo.codarticulo : null, codfamilia: v.alcance === 'familia' ? v.codfamilia : null,
        dias: v.dias.length === 7 ? null : v.dias, activa: v.activa,
      },
    });
    enviando.current = false;
    setGuardando(false);
    if (r.ok) {
      onGuardada(r.data);
      return;
    }
    const { dias, ...resto } = Object.fromEntries(Object.entries(r.errores).map(([k, m]) => [k.split('.')[0], m]));
    mostrarErrores(Object.keys(r.errores).length ? { ...resto, dias, general: 'Revisa los datos marcados.' } : { general: r.mensaje });
  };

  const alternarDia = (n) => poner('dias')(v.dias.includes(n) ? v.dias.filter((d) => d !== n) : [...v.dias, n].sort((a, b) => a - b));

  const numero = (campo, etiqueta, props = {}) => (
    <Campo etiqueta={etiqueta} error={errores[campo]}>
      <input type="text" inputMode="numeric" autoComplete="off" value={v[campo]} aria-invalid={Boolean(errores[campo])} className={claseInput(errores[campo], 'text-right tabular-nums')}
        onChange={(e) => poner(campo)(e.target.value.replace(/\D/g, '').slice(0, 3))} {...props} />
    </Campo>
  );

  return (
    <Modal abierto={isOpen} onCerrar={onClose} bloqueado={guardando} ancho="lg" titulo={promocion ? 'Editar promoción' : 'Nueva promoción'} pie={(
      <>
        <Boton onClick={onClose} disabled={guardando}>Cancelar</Boton>
        <Boton type="submit" form="form-promocion" variante="primario" cargando={guardando}>{guardando ? 'Guardando' : promocion ? 'Guardar cambios' : 'Crear promoción'}</Boton>
      </>
    )}>
      <form id="form-promocion" ref={formRef} onSubmit={guardar} noValidate className="grid items-start gap-5 md:grid-cols-[minmax(0,1fr)_232px]">
        <div className="min-w-0 space-y-5">
          <AvisoError>{errores.general}</AvisoError>
          <Seccion titulo="¿Qué ofreces?">
            <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Tipo de promoción">
              {Object.entries(TIPOS).map(([clave, t]) => (
                <Opcion key={clave} activa={v.tipo === clave} titulo={t.nombre} onElegir={() => ponerTipo(clave)}>{t.ayuda}</Opcion>
              ))}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-4">
              {v.tipo === 'lleva_paga' ? <>{numero('lleva', 'Lleva')}{numero('paga', 'Paga')}</> : (
                <>
                  {v.tipo === 'por_cantidad' && numero('desde', 'Desde cuántas unidades', { inputMode: 'decimal', placeholder: 'Ej. 6', onChange: (e) => poner('desde')(limpiarCantidad(e.target.value)) })}
                  <Campo etiqueta={v.tipo === 'precio' ? 'Precio de la promoción' : 'Descuento'} error={errores.valor}>
                    {v.tipo === 'precio'
                      ? <InputMonto valor={v.valor} error={errores.valor} placeholder="0.00" onCambio={poner('valor')} />
                      : <InputPorcentaje valor={v.valor} error={errores.valor} placeholder="Ej. 20" onCambio={poner('valor')} />}
                  </Campo>
                </>
              )}
            </div>
          </Seccion>

          <Seccion titulo="¿A qué se aplica?">
            <div className={cn('grid gap-2', v.tipo === 'precio' ? 'grid-cols-2' : 'sm:grid-cols-3')} role="radiogroup" aria-label="Alcance">
              {[['articulo', 'Un artículo'], ['familia', 'Una familia'], ['todo', 'Toda la tienda']].filter(([c]) => c !== 'todo' || v.tipo !== 'precio').map(([clave, t]) => (
                <Opcion key={clave} activa={v.alcance === clave} titulo={t} onElegir={() => poner('alcance')(clave)} />
              ))}
            </div>
            <TextoError>{errores.alcance}</TextoError>
            {v.alcance === 'articulo' && (
              <div className="mt-4"><BuscadorArticulo articulo={v.articulo} error={errores.codarticulo} onElegir={(a) => { poner('articulo')(a); setErrores((p) => ({ ...p, codarticulo: undefined })); }} /></div>
            )}
            {v.alcance === 'familia' && (
              <Campo etiqueta="Familia" className="mt-4" error={errores.codfamilia} ayuda={familias.length ? undefined : 'Aún no hay familias. Créalas en Familias.'}>
                <select className={claseInput(errores.codfamilia, 'pr-9')} value={v.codfamilia} aria-invalid={Boolean(errores.codfamilia)} onChange={(e) => poner('codfamilia')(e.target.value)}>
                  <option value="">Elige una familia</option>
                  {familias.map((f) => <option key={f.codfamilia} value={f.codfamilia}>{f.nombre}</option>)}
                </select>
              </Campo>
            )}
          </Seccion>

          <Seccion titulo="¿Cuándo?">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Campo etiqueta="Empieza" error={errores.inicia}>
                <input type="date" value={v.inicia} aria-invalid={Boolean(errores.inicia)} className={claseInput(errores.inicia)} onChange={(e) => poner('inicia')(e.target.value)} />
              </Campo>
              <Campo etiqueta="Último día" opcional error={errores.termina} ayuda="Vacío: sin fecha de fin.">
                <input type="date" value={v.termina} min={v.inicia} aria-invalid={Boolean(errores.termina)} className={claseInput(errores.termina)} onChange={(e) => poner('termina')(e.target.value)} />
              </Campo>
            </div>
            <div className="mt-4 grid grid-cols-7 gap-1.5" role="group" aria-label="Días de la semana">
              {DIAS.map((d) => {
                const activo = v.dias.includes(d.n);
                return (
                  <button key={d.n} type="button" aria-pressed={activo} aria-label={d.nombre} onClick={() => alternarDia(d.n)}
                    className={cn('min-h-[42px] rounded-control border text-sm font-semibold transition-colors duration-150', foco,
                      activo ? 'border-marca-600 bg-marca-50 text-marca-900' : 'border-slate-300 text-slate-600 hover:bg-slate-50')}>
                    {d.corto}
                  </button>
                );
              })}
            </div>
            {errores.dias ? <TextoError>{errores.dias}</TextoError> : v.dias.length > 0 && <p className="mt-1.5 text-sm text-slate-600">{textoDias(v.dias)}. Toca un día para quitarlo o ponerlo.</p>}
          </Seccion>

          <Seccion titulo="¿Cómo se llama?">
            <Campo etiqueta="Nombre" opcional error={errores.nombre} ayuda="Sale en el punto de venta y en el ticket. Vacío: se usa el sugerido.">
              <input type="text" maxLength={60} value={v.nombre} placeholder={sugerido || 'Ej. Oferta de fin de mes'} aria-invalid={Boolean(errores.nombre)}
                className={claseInput(errores.nombre)} onChange={(e) => poner('nombre')(e.target.value)} />
            </Campo>
          </Seccion>
        </div>

        <aside className="rounded-tarjeta bg-slate-100 p-4 md:sticky md:top-0" aria-live="polite" aria-label="Así se cobra">
          <Etiqueta promocion={v} grande />
          <p className="mt-4 text-sm font-medium text-slate-600">
            Así se cobra{muestra && !conPrecioReal && v.tipo !== 'precio' ? `, por ejemplo a S/ ${PRECIO_EJEMPLO}.00` : ''}
          </p>
          {muestra ? (
            <>
              <p className="mt-0.5 font-semibold tabular-nums text-slate-950">{muestra.texto}</p>
              {muestra.detalle && <p className="mt-1 text-sm text-slate-700">{muestra.detalle}</p>}
              {muestra.aviso && <p className="mt-1.5 text-sm font-medium text-amber-800">{muestra.aviso}</p>}
            </>
          ) : <p className="mt-0.5 text-sm text-slate-700">Completa la rebaja y aquí verás un ejemplo.</p>}
        </aside>
      </form>
    </Modal>
  );
};

export default PromocionForm;
