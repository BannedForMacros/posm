// Crear o editar una promoción. Cada tipo se explica con un ejemplo que cambia al escribir.
import React, { useEffect, useRef, useState } from 'react';
import Modal from '@/Components/ui/Modal';
import { cn } from '@/lib/utils';
import { Campo, PieFormulario } from '@/Pages/ArticuloManage/components/ArticuloForm';
import { limpiarCantidad, limpiarPrecio } from '@/Pages/Ventas/utils/venta';
import { AvisoError, FORMULARIO, InputMonto, TextoError, claseInput } from '@/Pages/Caja/components/comunes';
import { pedir } from '@/Pages/Caja/utils/caja';
import { DIAS, PRECIO_EJEMPLO, TIPOS, ejemplo, regla, textoDias } from '../utils/promocion';
import BuscadorArticulo from './BuscadorArticulo';

const TODOS = DIAS.map((d) => d.n);
const foco = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-marca-500 focus-visible:ring-offset-2';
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
  <span className="relative mt-1 block">
    <input type="text" inputMode="decimal" autoComplete="off" value={valor} aria-invalid={Boolean(error)}
      className={claseInput(error, 'mt-0 pl-4 pr-11 text-right tabular-nums')} onChange={(e) => onCambio(limpiarPrecio(e.target.value))} {...props} />
    <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-base text-slate-500" aria-hidden="true">%</span>
  </span>
);

const Opcion = ({ activa, onElegir, titulo, children }) => (
  <button type="button" role="radio" aria-checked={activa} onClick={onElegir}
    className={cn('min-h-[44px] rounded-lg border px-4 py-2.5 text-left transition-colors duration-150', foco,
      activa ? 'border-marca-600 bg-marca-50' : 'border-slate-300 hover:bg-slate-50')}>
    <span className="block text-base font-semibold text-slate-950">{titulo}</span>
    {children && <span className="mt-0.5 block text-[15px] text-slate-600">{children}</span>}
  </button>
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
    if (['porcentaje', 'por_cantidad'].includes(v.tipo) && !(valor > 0 && valor <= 100)) e.valor = 'Escribe un descuento entre 0 y 100 %.';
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

  return (
    <Modal isOpen={isOpen} onClose={guardando ? () => {} : onClose} title={promocion ? 'Editar promoción' : 'Nueva promoción'}>
      <form ref={formRef} onSubmit={guardar} noValidate className={cn('space-y-6 p-1', FORMULARIO)}>
        <section>
          <h3 className="text-base font-semibold text-slate-950">¿Qué ofreces?</h3>
          <div className="mt-2 grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Tipo de promoción">
            {Object.entries(TIPOS).map(([clave, t]) => (
              <Opcion key={clave} activa={v.tipo === clave} titulo={t.nombre} onElegir={() => ponerTipo(clave)}>{t.ayuda}</Opcion>
            ))}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-4">
            {v.tipo === 'lleva_paga' ? (
              <>
                <Campo label="Lleva" requerido error={errores.lleva}>
                  <input type="text" inputMode="numeric" autoComplete="off" value={v.lleva} aria-invalid={Boolean(errores.lleva)}
                    className={claseInput(errores.lleva, 'text-right tabular-nums')} onChange={(e) => poner('lleva')(e.target.value.replace(/\D/g, '').slice(0, 3))} />
                </Campo>
                <Campo label="Paga" requerido error={errores.paga}>
                  <input type="text" inputMode="numeric" autoComplete="off" value={v.paga} aria-invalid={Boolean(errores.paga)}
                    className={claseInput(errores.paga, 'text-right tabular-nums')} onChange={(e) => poner('paga')(e.target.value.replace(/\D/g, '').slice(0, 3))} />
                </Campo>
              </>
            ) : (
              <>
                {v.tipo === 'por_cantidad' && (
                  <Campo label="Desde (cantidad)" requerido error={errores.desde}>
                    <input type="text" inputMode="decimal" autoComplete="off" placeholder="Ej. 6" value={v.desde} aria-invalid={Boolean(errores.desde)}
                      className={claseInput(errores.desde, 'text-right tabular-nums')} onChange={(e) => poner('desde')(limpiarCantidad(e.target.value))} />
                  </Campo>
                )}
                <div className={v.tipo === 'por_cantidad' ? '' : 'col-span-2'}>
                  <Campo label={v.tipo === 'precio' ? 'Precio de la promoción' : 'Descuento'} requerido error={errores.valor}>
                    {v.tipo === 'precio'
                      ? <InputMonto valor={v.valor} error={errores.valor} placeholder="0.00" onCambio={poner('valor')} />
                      : <InputPorcentaje valor={v.valor} error={errores.valor} placeholder="Ej. 20" onCambio={poner('valor')} />}
                  </Campo>
                </div>
              </>
            )}
          </div>
        </section>

        <section className="border-t border-slate-200 pt-5">
          <h3 className="text-base font-semibold text-slate-950">¿A qué se aplica?</h3>
          <div className="mt-2 grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Alcance">
            {[['articulo', 'Un artículo'], ['familia', 'Una familia'], ['todo', 'Toda la tienda']].filter(([c]) => c !== 'todo' || v.tipo !== 'precio').map(([clave, t]) => (
              <Opcion key={clave} activa={v.alcance === clave} titulo={t} onElegir={() => poner('alcance')(clave)} />
            ))}
          </div>
          <TextoError>{errores.alcance}</TextoError>
          {v.alcance === 'articulo' && (
            <div className="mt-4"><BuscadorArticulo articulo={v.articulo} error={errores.codarticulo} onElegir={(a) => { poner('articulo')(a); setErrores((p) => ({ ...p, codarticulo: undefined })); }} /></div>
          )}
          {v.alcance === 'familia' && (
            <div className="mt-4">
              <Campo label="Familia" error={errores.codfamilia} ayuda={familias.length ? undefined : 'Aún no hay familias. Créalas en Mantenimiento.'}>
                <select className={claseInput(errores.codfamilia, 'pr-9')} value={v.codfamilia} aria-invalid={Boolean(errores.codfamilia)} onChange={(e) => poner('codfamilia')(e.target.value)}>
                  <option value="">Elige una familia</option>
                  {familias.map((f) => <option key={f.codfamilia} value={f.codfamilia}>{f.nombre}</option>)}
                </select>
              </Campo>
            </div>
          )}
        </section>

        <div className="rounded-lg bg-slate-100 px-4 py-3" aria-live="polite">
          <p className="text-[15px] font-medium text-slate-600">
            Así se cobra{muestra && !conPrecioReal && v.tipo !== 'precio' ? `, por ejemplo con un precio de S/ ${PRECIO_EJEMPLO}.00` : ''}
          </p>
          {muestra ? (
            <>
              <p className="mt-0.5 text-lg font-semibold tabular-nums text-slate-950">{muestra.texto}</p>
              {muestra.detalle && <p className="mt-0.5 text-[15px] text-slate-700">{muestra.detalle}</p>}
              {muestra.aviso && <p className="mt-1 text-[15px] font-medium text-amber-800">{muestra.aviso}</p>}
            </>
          ) : <p className="mt-0.5 text-[15px] text-slate-700">Completa los datos de arriba y aquí verás un ejemplo.</p>}
        </div>

        <section className="border-t border-slate-200 pt-5">
          <h3 className="text-base font-semibold text-slate-950">¿Cuándo?</h3>
          <div className="mt-2 grid gap-4 sm:grid-cols-2">
            <Campo label="Empieza" requerido error={errores.inicia}>
              <input type="date" value={v.inicia} aria-invalid={Boolean(errores.inicia)} className={claseInput(errores.inicia)} onChange={(e) => poner('inicia')(e.target.value)} />
            </Campo>
            <Campo label="Termina" error={errores.termina} ayuda="Ese día todavía vale. Vacío: sin fecha de fin.">
              <input type="date" value={v.termina} min={v.inicia} aria-invalid={Boolean(errores.termina)} className={claseInput(errores.termina)} onChange={(e) => poner('termina')(e.target.value)} />
            </Campo>
          </div>
          <div className="mt-4" role="group" aria-label="Días de la semana">
            <p className="text-[15px] font-medium text-slate-700">Días</p>
            <div className="mt-1 grid grid-cols-4 gap-2 sm:grid-cols-7">
              {DIAS.map((d) => {
                const activo = v.dias.includes(d.n);
                return (
                  <button key={d.n} type="button" aria-pressed={activo} aria-label={d.nombre} onClick={() => alternarDia(d.n)}
                    className={cn('min-h-[44px] rounded-lg border text-[15px] font-semibold transition-colors duration-150', foco,
                      activo ? 'border-marca-600 bg-marca-50 text-marca-900' : 'border-slate-300 text-slate-600 hover:bg-slate-50')}>
                    {d.corto}
                  </button>
                );
              })}
            </div>
            {errores.dias ? <TextoError>{errores.dias}</TextoError> : v.dias.length > 0 && <p className="mt-1.5 text-[15px] text-slate-600">{textoDias(v.dias)}. Toca un día para quitarlo o ponerlo.</p>}
          </div>
        </section>

        <section className="border-t border-slate-200 pt-5">
          <Campo label="Nombre" error={errores.nombre} ayuda="Aparece en el punto de venta y en el ticket. Si lo dejas vacío se usa el sugerido.">
            <input type="text" maxLength={60} value={v.nombre} placeholder={sugerido || 'Ej. Oferta de fin de mes'} aria-invalid={Boolean(errores.nombre)}
              className={claseInput(errores.nombre)} onChange={(e) => poner('nombre')(e.target.value)} />
          </Campo>
        </section>

        <AvisoError>{errores.general}</AvisoError>
        <div className="pie">
          <PieFormulario onCancelar={onClose} onGuardar={guardar} guardando={guardando} textoGuardar={promocion ? 'Guardar cambios' : 'Crear promoción'} />
        </div>
      </form>
    </Modal>
  );
};

export default PromocionForm;
