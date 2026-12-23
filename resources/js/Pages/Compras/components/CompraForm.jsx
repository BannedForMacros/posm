// Registrar o editar una compra, con el orden de una factura: proveedor y comprobante arriba, líneas y total a la derecha.
// Al editar solo cambian la fecha y las líneas: es lo único que guarda el servidor (sp_actualizarFacturacion).
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronRight, Truck } from 'lucide-react';
import { Aviso, AvisoError, Boton, Campo, Interruptor, Modal, TextoError, claseInput, confirmar, foco, toast } from '@/Components/kit';
import { cn } from '@/lib/utils';
import { pedir } from '@/Pages/Caja/utils/caja';
import { formatoCantidad, formatoSoles } from '@/Pages/Ventas/utils/venta';
import { useCatalogo, useLista } from '../hooks/useCompras';
import { NOTA_CREDITO, comprobante, conPermisoDeStock, totales } from '../utils';
import BuscarArticulo from './BuscarArticulo';
import BuscarProveedor from './BuscarProveedor';
import LineasCompra from './LineasCompra';
import { plural } from './Lista';

const VACIA = { tipo_documento: '', fecha: '', num_serie: '', num_documento: '', proveedor: null, almacen_id: '', con_mercaderia: true };
let serie = 0;
const nuevaLinea = (l) => ({ clave: ++serie, ...l });
const texto = (n) => String(Number(n));

/** Campos con foco a pedido: `campos(nombre)` es la ref y `campos.enfocar(nombre)` lleva el cursor ahí. */
const useCampos = () => {
  const nodos = useRef({});
  const [campos] = useState(() => {
    const ref = (nombre) => (nodo) => { nodos.current[nombre] = nodo; };
    ref.enfocar = (nombre) => nodos.current[nombre]?.focus();
    ref.tieneFoco = (nombre) => Boolean(nodos.current[nombre]) && nodos.current[nombre] === document.activeElement;
    return ref;
  });
  return campos;
};

const Fijo = ({ etiqueta, children }) => (
  <div className="min-w-0"><dt className="text-sm font-medium text-slate-600">{etiqueta}</dt><dd className="mt-0.5 break-words font-medium text-slate-950">{children}</dd></div>
);

const CompraForm = ({ abierto, compra = null, onCerrar, onGuardada }) => {
  const editando = Boolean(compra);
  const [v, setV] = useState(VACIA);
  const [lineas, setLineas] = useState([]);
  const [cargandoLineas, setCargandoLineas] = useState(false);
  const [errores, setErrores] = useState({});
  const [guardando, setGuardando] = useState(false);
  const [tocada, setTocada] = useState(false);
  const [ventana, setVentana] = useState(null); // 'proveedor' | { linea: número | null }
  const enfocarLuego = useRef(null);
  const cuerpo = useRef(null);
  const campos = useCampos();
  const catalogo = useCatalogo(abierto);
  const almacenes = useLista('/api/almacenes', abierto && !editando);
  const tipos = useLista('/api/tipo_documento', abierto && !editando);

  const traerLineas = useCallback(async () => {
    setCargandoLineas(true);
    const r = await pedir(`/api/detalle-facturacion?facturacion_id=${compra.id}`);
    setCargandoLineas(false);
    setErrores(r.ok ? {} : { carga: r.mensaje });
    if (r.ok) setLineas(r.data.map((d) => nuevaLinea({ cod_articulo: d.cod_articulo, nombre_articulo: d.nombre_articulo, cantidad: texto(d.cantidad), precio_unitario: texto(d.precio_unitario) })));
  }, [compra]);

  useEffect(() => {
    if (!abierto) return;
    setV({ ...VACIA, fecha: compra?.fecha ? String(compra.fecha).slice(0, 10) : '' });
    setLineas([]);
    setErrores({});
    setTocada(false);
    setVentana(null);
    if (compra) traerLineas();
  }, [abierto, compra, traerLineas]);

  const poner = (campo, valor) => {
    setV((p) => ({ ...p, [campo]: valor }));
    setErrores((p) => ({ ...p, [campo]: undefined }));
    setTocada(true);
  };
  const cambiarLinea = (i, campo, valor) => {
    setLineas((l) => l.map((x, n) => (n === i ? { ...x, [campo]: valor } : x)));
    setErrores((p) => ({ ...p, lineas: p.lineas && { ...p.lineas, [i]: undefined } }));
    setTocada(true);
  };
  const quitarLinea = (i) => {
    setLineas((l) => l.filter((_, n) => n !== i));
    setErrores((p) => ({ ...p, lineas: undefined }));
    setTocada(true);
  };

  const elegirArticulo = (a) => {
    const datos = { cod_articulo: a.codarticulo, nombre_articulo: a.nombrearticulo || a.nombrecorto };
    const repetida = lineas.findIndex((l) => String(l.cod_articulo) === String(a.codarticulo));
    let destino;
    if (ventana.linea !== null) {
      destino = lineas[ventana.linea].clave;
      setLineas((l) => l.map((x, n) => (n === ventana.linea ? { ...x, ...datos } : x)));
    } else if (repetida >= 0) {
      // Ya está en la compra: se suma uno en vez de repetir la línea.
      destino = lineas[repetida].clave;
      setLineas((l) => l.map((x, n) => (n === repetida ? { ...x, cantidad: texto((Number(x.cantidad) || 0) + 1) } : x)));
    } else {
      const linea = nuevaLinea({ ...datos, cantidad: '1', precio_unitario: '' });
      destino = linea.clave;
      setLineas((l) => [...l, linea]);
    }
    setErrores((p) => ({ ...p, detalles: undefined, lineas: undefined }));
    setTocada(true);
    enfocarLuego.current = `cantidad-${destino}`;
    setVentana(null);
  };

  // Las ventanas de búsqueda devuelven el foco a su botón al terminar de cerrarse (una o dos, según el caso):
  // se insiste con la cantidad hasta que el foco se queda ahí.
  useEffect(() => {
    if (ventana || !enfocarLuego.current) return undefined;
    const campo = enfocarLuego.current;
    enfocarLuego.current = null;
    let intentos = 0;
    let firmes = 0;
    const reloj = setInterval(() => {
      firmes = campos.tieneFoco(campo) ? firmes + 1 : 0;
      intentos += 1;
      if (firmes === 3 || intentos > 10) terminar();
      else if (!firmes) campos.enfocar(campo);
    }, 100);
    // En cuanto la persona escribe o avanza desde ahí, ya no se le mueve el foco.
    const alTeclear = () => { if (campos.tieneFoco(campo)) terminar(); };
    const terminar = () => { clearInterval(reloj); window.removeEventListener('keydown', alTeclear, true); };
    window.addEventListener('keydown', alTeclear, true);
    return terminar;
  }, [ventana, campos]);

  const suma = totales(lineas);
  const esNota = Number(editando ? compra.tipo_documento : v.tipo_documento) === NOTA_CREDITO;
  // Solo una nota de crédito puede no mover mercadería: a veces el proveedor devuelve dinero, no productos.
  const mueveStock = editando ? Boolean(compra.mueve_stock) : !esNota || v.con_mercaderia;

  const revisar = () => {
    const e = {};
    if (!editando) {
      if (!v.proveedor) e.proveedor = 'Elige el proveedor.';
      if (!v.tipo_documento) e.tipo_documento = 'Elige el tipo de comprobante.';
      if (!v.num_serie.trim()) e.num_serie = 'Falta la serie.';
      if (!v.num_documento.trim()) e.num_documento = 'Falta el número.';
      if (!v.almacen_id) e.almacen_id = 'Elige a qué almacén ingresa.';
    }
    if (!v.fecha) e.fecha = 'Pon la fecha del comprobante.';
    if (lineas.length === 0) e.detalles = 'Agrega al menos un artículo.';
    const malas = Object.fromEntries(lineas.map((l, i) => [i, { cantidad: !(Number(l.cantidad) > 0), precio: l.precio_unitario === '' }]).filter(([, m]) => m.cantidad || m.precio));
    if (Object.keys(malas).length) { e.lineas = malas; e.detalles = 'Completa la cantidad y el costo de las líneas marcadas.'; }
    return e;
  };

  const guardar = async () => {
    if (guardando || cargandoLineas) return;
    const locales = revisar();
    if (Object.keys(locales).length) {
      setErrores(locales);
      requestAnimationFrame(() => {
        const primero = cuerpo.current?.querySelector('[aria-invalid="true"], [role="alert"]');
        primero?.scrollIntoView({ block: 'center', behavior: 'smooth' });
        primero?.focus?.({ preventScroll: true });
      });
      return;
    }
    const detalles = lineas.map((l) => ({ cod_articulo: l.cod_articulo, cantidad: l.cantidad, precio_unitario: l.precio_unitario }));
    const valor_compra = suma.total.toFixed(2);
    setGuardando(true);
    const r = await conPermisoDeStock((permitir_negativo) => (editando
      ? pedir(`/api/facturacion/${compra.id}`, { metodo: 'PUT', cuerpo: { fecha: v.fecha, valor_compra, detalles, permitir_negativo } })
      : pedir('/api/facturacion', {
        metodo: 'POST',
        cuerpo: { tipo_documento: v.tipo_documento, fecha: v.fecha, num_serie: v.num_serie.trim(), num_documento: v.num_documento.trim(), cod_proveedor: v.proveedor.id, valor_compra, detalles, generar_almacen: mueveStock, almacen_id: Number(v.almacen_id), permitir_negativo },
      })), { confirmar: 'Guardar igual' });
    setGuardando(false);
    if (!r) return;
    if (!r.ok) {
      // Los errores del servidor sobre las líneas llegan como "detalles.0.cantidad".
      const propios = Object.fromEntries(Object.entries(r.errores).filter(([k]) => k in VACIA));
      setErrores({ ...propios, general: Object.keys(propios).length ? '' : Object.values(r.errores)[0] || r.mensaje });
      cuerpo.current?.scrollIntoView({ block: 'start' });
      return;
    }
    toast(editando ? 'Compra actualizada' : 'Compra registrada');
    onGuardada();
  };

  const cerrar = async () => {
    if (tocada && !(await confirmar({
      titulo: editando ? '¿Salir sin guardar los cambios?' : '¿Descartar esta compra?',
      texto: 'Se pierde lo que escribiste en esta ventana.', confirmar: editando ? 'Salir sin guardar' : 'Descartar', cancelar: 'Seguir aquí',
    }))) return;
    onCerrar();
  };

  const nombreAlmacen = almacenes.datos.find((a) => String(a.id) === String(v.almacen_id))?.nombre;

  return (
    <Modal abierto={abierto} onCerrar={cerrar} ancho="xl" bloqueado={guardando}
      titulo={editando ? 'Editar compra' : 'Registrar compra'}
      detalle={editando ? undefined : 'Copia los datos tal como están en el comprobante.'}
      pie={(
        <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-end">
          <p className="flex items-baseline justify-between gap-3 lg:hidden sm:mr-auto"><span className="text-slate-600">Total</span><strong className="text-xl tabular-nums text-slate-950">{formatoSoles(suma.total)}</strong></p>
          <div className="grid grid-cols-[auto_1fr] gap-2 sm:flex">
            <Boton onClick={cerrar} disabled={guardando}>Cancelar</Boton>
            <Boton variante="primario" onClick={guardar} cargando={guardando} disabled={cargandoLineas || Boolean(errores.carga)}>{guardando ? 'Guardando' : editando ? 'Guardar cambios' : 'Registrar compra'}</Boton>
          </div>
        </div>
      )}>
      <div ref={cuerpo} className="space-y-5">
        <AvisoError>{errores.general}</AvisoError>
        <AvisoError onReintentar={traerLineas}>{errores.carga}</AvisoError>
        <AvisoError onReintentar={() => { almacenes.recargar(); tipos.recargar(); }}>{!editando && (almacenes.error || tipos.error)}</AvisoError>

        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_288px]">
          {editando ? (
            <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
              <div className="sm:col-span-2"><Fijo etiqueta="Proveedor"><span className="text-lg font-semibold">{compra.nombre_proveedor}</span><span className="block text-sm font-normal text-slate-600">RUC {compra.ruc_proveedor}</span></Fijo></div>
              <Campo etiqueta="Fecha del comprobante" error={errores.fecha}>
                <input type="date" value={v.fecha} aria-invalid={Boolean(errores.fecha)} className={claseInput(errores.fecha)} onChange={(e) => poner('fecha', e.target.value)} />
              </Campo>
              <Fijo etiqueta="Ingresó a">{compra.almacen_nombre ?? 'Sin almacén'}{compra.sucursal_nombre && <span className="block text-sm font-normal text-slate-600">{compra.sucursal_nombre}</span>}</Fijo>
            </dl>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <p className="text-sm font-medium text-slate-800" id="compra-proveedor">Proveedor</p>
                <button type="button" onClick={() => setVentana('proveedor')} aria-labelledby="compra-proveedor compra-proveedor-valor" aria-invalid={Boolean(errores.proveedor)}
                  className={cn('mt-1.5 flex min-h-[62px] w-full items-center gap-3 rounded-control border bg-white px-3 py-2 text-left transition-colors duration-150 hover:bg-slate-50', foco,
                    errores.proveedor ? 'border-red-500' : 'border-slate-300 hover:border-slate-400')}>
                  <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-lg', v.proveedor ? 'bg-marca-50 text-marca-700' : 'bg-slate-100 text-slate-600')}><Truck className="h-5 w-5" aria-hidden="true" /></span>
                  <span className="min-w-0 flex-1" id="compra-proveedor-valor">
                    <span className={cn('block break-words font-semibold', v.proveedor ? 'text-slate-950' : 'text-slate-700')}>{v.proveedor ? v.proveedor.razon_social : 'Elegir proveedor'}</span>
                    {v.proveedor && <span className="block text-sm text-slate-600">RUC {v.proveedor.ruc}</span>}
                  </span>
                  {v.proveedor ? <span className="text-sm font-semibold text-marca-700">Cambiar</span> : <ChevronRight className="h-5 w-5 text-slate-500" aria-hidden="true" />}
                </button>
                <TextoError>{errores.proveedor}</TextoError>
              </div>
              <Campo etiqueta="Fecha del comprobante" error={errores.fecha}>
                <input type="date" value={v.fecha} aria-invalid={Boolean(errores.fecha)} className={claseInput(errores.fecha)} onChange={(e) => poner('fecha', e.target.value)} />
              </Campo>
              <Campo etiqueta={esNota ? 'Sale del almacén' : 'Ingresa al almacén'} error={errores.almacen_id}>
                <select value={v.almacen_id} aria-invalid={Boolean(errores.almacen_id)} className={claseInput(errores.almacen_id, 'pr-9')} onChange={(e) => poner('almacen_id', e.target.value)}>
                  <option value="">Elige un almacén</option>
                  {almacenes.datos.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
                </select>
              </Campo>
            </div>
          )}

          {/* El recuadro del comprobante, donde lo lleva toda factura peruana. */}
          <div className="rounded-tarjeta border-2 border-slate-300 p-4">
            {editando ? (
              <div className="py-3 text-center">
                <p className="text-sm text-slate-600">{compra.tipo_documento_descripcion ?? 'Comprobante'}</p>
                <p className="mt-1 break-words text-2xl font-bold tracking-tight text-slate-950">{comprobante(compra)}</p>
              </div>
            ) : (
              <>
                <Campo etiqueta="Tipo de comprobante" error={errores.tipo_documento}>
                  <select value={v.tipo_documento} aria-invalid={Boolean(errores.tipo_documento)} className={claseInput(errores.tipo_documento, 'pr-9')} onChange={(e) => poner('tipo_documento', e.target.value)}>
                    <option value="">Elige el tipo</option>
                    {tipos.datos.map((t) => <option key={t.id} value={t.id}>{t.descripcion}</option>)}
                  </select>
                </Campo>
                <div className="mt-4 grid grid-cols-[96px_minmax(0,1fr)] gap-3">
                  <Campo etiqueta="Serie" error={errores.num_serie}>
                    <input type="text" maxLength={50} autoComplete="off" spellCheck={false} placeholder="F001" value={v.num_serie} aria-invalid={Boolean(errores.num_serie)} className={claseInput(errores.num_serie, 'font-semibold')} onChange={(e) => poner('num_serie', e.target.value)} />
                  </Campo>
                  <Campo etiqueta="Número" error={errores.num_documento}>
                    <input type="text" maxLength={50} autoComplete="off" spellCheck={false} placeholder="00012345" value={v.num_documento} aria-invalid={Boolean(errores.num_documento)} className={claseInput(errores.num_documento, 'font-semibold tabular-nums')} onChange={(e) => poner('num_documento', e.target.value)} />
                  </Campo>
                </div>
              </>
            )}
          </div>

          <div className="min-w-0">
            <LineasCompra lineas={lineas} porCodigo={catalogo.porCodigo} cargando={cargandoLineas} errores={errores} registrar={campos}
              onCambiar={cambiarLinea} onQuitar={quitarLinea} onAgregar={() => setVentana({ linea: null })} onCambiarArticulo={(linea) => setVentana({ linea })} />
            <TextoError>{errores.detalles}</TextoError>
          </div>

          <aside className="rounded-tarjeta bg-slate-100 p-4 lg:sticky lg:top-0" aria-label="Totales de la compra">
            <dl className="space-y-2 tabular-nums">
              <div className="flex justify-between gap-3 text-slate-700"><dt>Artículos</dt><dd>{lineas.length}</dd></div>
              <div className="flex justify-between gap-3 text-slate-700"><dt>Unidades</dt><dd>{formatoCantidad(suma.unidades)}</dd></div>
              <div className="border-t border-slate-300 pt-3">
                <dt className="text-sm font-medium text-slate-600">Total de la compra</dt>
                <dd className="mt-0.5 break-words text-right text-[32px] font-bold leading-tight tracking-tight text-slate-950" aria-live="polite">{formatoSoles(suma.total)}</dd>
              </div>
            </dl>
            {!editando && mueveStock && nombreAlmacen && suma.unidades > 0 && <p className="mt-3 border-t border-slate-300 pt-3 text-sm text-slate-700">Al registrar, {esNota ? (suma.unidades === 1 ? 'sale' : 'salen') : suma.unidades === 1 ? 'entra' : 'entran'} <strong className="font-semibold text-slate-950">{plural(suma.unidades, 'unidad', 'unidades')}</strong> {esNota ? 'del' : 'al'} stock de {nombreAlmacen}.</p>}
          </aside>
        </div>

        {!editando && esNota && (
          <Interruptor activo={v.con_mercaderia} onCambio={(si) => poner('con_mercaderia', si)} etiqueta="Devolviste mercadería al proveedor" ayuda={v.con_mercaderia ? 'Lo que anotes sale del stock.' : 'Es solo un descuento o dinero a favor: el stock no cambia.'} className="rounded-tarjeta border border-slate-200 p-4" />
        )}
        {editando && !cargandoLineas && <Aviso>{mueveStock ? 'Si cambias cantidades, el stock se corrige solo y la diferencia queda anotada en el kardex.' : 'Esta compra no movió stock: cambiar cantidades no toca el inventario.'}</Aviso>}
      </div>

      <BuscarProveedor abierto={ventana === 'proveedor'} onCerrar={() => setVentana(null)} onElegir={(p) => { poner('proveedor', p); setVentana(null); }} />
      <BuscarArticulo abierto={typeof ventana === 'object' && ventana !== null} catalogo={catalogo} onCerrar={() => setVentana(null)} onElegir={elegirArticulo} />
    </Modal>
  );
};

export default CompraForm;
