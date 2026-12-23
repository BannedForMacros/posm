// Punto de venta a pantalla completa.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Head, usePage } from '@inertiajs/react';
import { MotionConfig } from 'framer-motion';
import { Printer, RefreshCw, TriangleAlert } from 'lucide-react';
import AperturaCaja from '@/Pages/Caja/components/AperturaCaja';
import CierreModal from '@/Pages/Caja/components/CierreModal';
import MovimientoModal from '@/Pages/Caja/components/MovimientoModal';
import { calcularTotales } from '@/Pages/Ventas/utils/venta';
import Aviso from './components/Aviso';
import BarraSuperior from './components/BarraSuperior';
import Carrito from './components/Carrito';
import CarritoMovil from './components/CarritoMovil';
import Catalogo from './components/Catalogo';
import ClienteDialogo from './components/ClienteDialogo';
import CobroDialogo from './components/CobroDialogo';
import { Boton } from './components/Dialogo';
import LineaDialogo from './components/LineaDialogo';
import useCarrito from './hooks/useCarrito';
import useCatalogo from './hooks/useCatalogo';
import useEsAncho from './hooks/useEsAncho';
import useTecladoGlobal from './hooks/useTecladoGlobal';
import { MAX_LINEAS, nuevaClave, errorStock, faltaCliente, resolverBusqueda, tienePrecio } from './utils/pos';
import { getJson, registrarVenta } from './utils/registrarVenta';

const conMouse = () => window.matchMedia('(pointer: fine)').matches;
let siguienteAviso = 1;

const Problema = ({ titulo, detalle, onReintentar }) => (
  <div className="m-auto flex max-w-md flex-col items-center gap-2 p-6 text-center" role="alert">
    <TriangleAlert className="h-10 w-10 text-amber-700" strokeWidth={1.5} />
    <p className="text-xl font-bold text-slate-950">{titulo}</p>
    <p className="text-base text-slate-600">{detalle}</p>
    <Boton onClick={onReintentar} className="mt-3"><RefreshCw className="h-5 w-5" /> Reintentar</Boton>
  </div>
);

const Cargando = () => (
  <div className="flex min-h-0 flex-1 motion-safe:animate-pulse" aria-busy="true" aria-label="Cargando el punto de venta">
    <div className="hidden w-[21rem] border-r border-slate-300 bg-white md:block lg:w-96" />
    <div className="flex-1 space-y-3 p-4">
      <div className="h-12 rounded-xl bg-slate-200" />
      <div className="h-11 w-2/3 rounded-lg bg-slate-200" />
      <div className="grid grid-cols-[repeat(auto-fill,minmax(9.25rem,1fr))] gap-2.5">
        {Array.from({ length: 18 }).map((_, i) => <div key={i} className="h-[8.5rem] rounded-xl bg-slate-200" />)}
      </div>
    </div>
  </div>
);

export default function Pos() {
  const { auth, empresaActual } = usePage().props;
  const ancho = useEsAncho();
  const [config, setConfig] = useState(null);
  const [errorConfig, setErrorConfig] = useState(false);
  const [turnoCerrado, setTurnoCerrado] = useState(null);
  const [dialogo, setDialogo] = useState(null); // { tipo: 'linea'|'cliente'|'cobro'|'movimiento'|'cierre', ... }
  const [aviso, setAviso] = useState(null);
  const [venta, setVenta] = useState(null); // última venta registrada, hasta que empieza la siguiente
  const [busqueda, setBusqueda] = useState('');
  const [toque, setToque] = useState(null);
  const [carritoAbierto, setCarritoAbierto] = useState(false);
  const busquedaRef = useRef(null);

  const cerrarAviso = useCallback(() => setAviso(null), []);
  const cerrarDialogo = useCallback(() => setDialogo(null), []);
  const avisar = useCallback((texto, opciones = {}) => setAviso({ id: siguienteAviso++, texto, ...opciones }), []);
  const avisarError = useCallback((texto) => avisar(texto, { error: true }), [avisar]);

  // ---- Datos de la caja ----
  const cargarConfig = useCallback(async () => {
    setErrorConfig(false);
    try {
      setConfig(await getJson('/api/ventas/configuracion'));
    } catch {
      setErrorConfig(true);
    }
  }, []);
  useEffect(() => { cargarConfig(); }, [cargarConfig]);

  const caja = config?.caja;
  const turnoId = config ? config.turno?.id ?? null : undefined;
  const venderSinStock = Boolean(caja?.vender_sin_stock);
  const { catalogo, masVendidos, error: errorCatalogo, recargar, descontar } = useCatalogo({
    turnoId, almacenId: caja?.almacen?.id, listaId: caja?.lista_precios?.id,
  });
  const carrito = useCarrito({
    turnoId,
    clavePendiente: `pos:carrito:pendiente:${empresaActual?.id}:${auth.user.id}`,
    catalogo,
    onAvisos: (avisos) => avisarError(avisos.join(' ')),
  });
  const { lineas, cliente } = carrito;

  // ---- Derivados ----
  const tipos = config?.tipos ?? [];
  const conSerie = tipos.filter((t) => t.serie);
  const tipo = conSerie.find((t) => t.codigo === carrito.tipo)
    ?? conSerie.find((t) => t.codigo === caja?.comprobante_defecto) ?? conSerie[0] ?? null;
  const total = useMemo(() => calcularTotales(lineas).total, [lineas]);
  const cantidades = useMemo(() => new Map(lineas.map((l) => [l.articulo.codarticulo, l.cantidad])), [lineas]);
  const erroresLinea = useMemo(() => new Map(
    lineas.map((l) => [l.articulo.codarticulo, errorStock(l.articulo, l.cantidad, venderSinStock)]).filter(([, e]) => e)
  ), [lineas, venderSinStock]);
  const problemaCliente = tipo ? faltaCliente(tipo.codigo, cliente, total, config.boleta_monto_identificacion) : null;

  // ---- Productos ----
  const marcar = (cod) => setToque((t) => ({ cod, n: (t?.n ?? 0) + 1 }));

  /** Suma al carrito; devuelve el motivo si no se puede. */
  const sumar = (articulo, cantidad, precio) => {
    const enCarrito = carrito.actual.current.lineas;
    const actual = enCarrito.find((l) => l.articulo.codarticulo === articulo.codarticulo);
    const fallo = !actual && enCarrito.length >= MAX_LINEAS
      ? `Un comprobante admite hasta ${MAX_LINEAS} productos distintos.`
      : errorStock(articulo, (actual?.cantidad ?? 0) + cantidad, venderSinStock);
    if (fallo) return fallo;
    carrito.sumar(articulo, cantidad, precio);
    marcar(articulo.codarticulo);
    setVenta(null);
    setAviso(null);
    return null;
  };

  const agregar = (articulo) => {
    const actual = carrito.actual.current.lineas.find((l) => l.articulo.codarticulo === articulo.codarticulo);
    const pidePrecio = !actual && !tienePrecio(articulo.precio);
    if (!articulo.por_medida && !pidePrecio) {
      const fallo = sumar(articulo, 1);
      if (fallo) avisarError(fallo);
      return;
    }
    if (!venderSinStock && articulo.stock !== null && articulo.stock <= 0) {
      avisarError(errorStock(articulo, 1, false));
      return;
    }
    setDialogo({
      tipo: 'linea', articulo, campos: [...(articulo.por_medida ? ['cantidad'] : []), ...(pidePrecio ? ['precio'] : [])],
      cantidad: articulo.por_medida ? '' : 1, precio: actual?.precio_unitario ?? articulo.precio,
    });
  };

  const editar = (linea) => setDialogo({
    tipo: 'linea', articulo: linea.articulo, campos: ['cantidad', 'precio'], cantidad: linea.cantidad, precio: linea.precio_unitario, editando: true,
  });

  const guardarLinea = (cantidad, precio) => {
    const { articulo, editando } = dialogo;
    const fallo = editando ? errorStock(articulo, cantidad, venderSinStock) : sumar(articulo, cantidad, precio);
    if (fallo) return fallo;
    if (editando) {
      carrito.fijar(articulo.codarticulo, cantidad, precio);
      marcar(articulo.codarticulo);
      setAviso(null);
    }
    cerrarDialogo();
    return null;
  };

  const deshacible = (texto, accion) => {
    const antes = carrito.actual.current;
    accion();
    avisar(texto, { accion: { texto: 'Deshacer', alTocar: () => { carrito.cambiar(antes); setAviso(null); } } });
  };
  const quitar = (linea) => deshacible(`Se quitó ${linea.articulo.nombre}.`, () => carrito.quitar(linea.articulo.codarticulo));
  const vaciar = () => deshacible('Se vació la venta.', () => carrito.vaciar());

  const restar = (linea) => {
    if (linea.cantidad <= 1) quitar(linea);
    else if (linea.articulo.por_medida) editar(linea);
    else {
      carrito.fijar(linea.articulo.codarticulo, Math.round((linea.cantidad - 1) * 10000) / 10000, linea.precio_unitario);
      setAviso(null);
    }
  };

  // ---- Comprobante, cliente y cobro ----
  const cambiarTipo = (t) => {
    if (t.serie) carrito.cambiar({ tipo: t.codigo });
    else avisarError(`Esta caja no tiene serie de ${t.nombre.toLowerCase()}. Pide a quien administra que la configure.`);
  };

  const abrirCobro = (clienteNuevo = cliente) => {
    if (!lineas.length) return avisarError('Agrega un producto para cobrar.');
    if (!tipo) return avisarError('Esta caja no tiene series para emitir comprobantes. Pide a quien administra que las configure.');
    const mala = lineas.find((l) => erroresLinea.has(l.articulo.codarticulo));
    if (mala) {
      marcar(mala.articulo.codarticulo);
      return avisarError(erroresLinea.get(mala.articulo.codarticulo));
    }
    if (total <= 0) return avisarError('El total es S/ 0.00. Revisa los precios y las cantidades.');
    setAviso(null);
    const motivo = faltaCliente(tipo.codigo, clienteNuevo, total, config.boleta_monto_identificacion);
    return setDialogo(motivo ? { tipo: 'cliente', motivo, seguir: true } : { tipo: 'cobro' });
  };

  const guardarCliente = (nuevo) => {
    carrito.cambiar({ cliente: nuevo });
    if (dialogo.seguir) abrirCobro(nuevo);
    else cerrarDialogo();
  };

  const soltarFoco = () => requestAnimationFrame(() => {
    if (conMouse()) busquedaRef.current?.focus();
    else document.activeElement?.blur?.();
  });

  const terminar = () => {
    carrito.vaciar();
    setDialogo(null);
    setCarritoAbierto(false);
    setBusqueda('');
    recargar();
    soltarFoco();
  };

  const cobrar = async (pagos) => {
    const clave = carrito.actual.current.clave ?? nuevaClave();
    carrito.cambiar({ clave });
    const r = await registrarVenta({
      clave,
      cod_documento: tipo.codigo,
      seri_venta: tipo.serie,
      almacen_id: caja.almacen.id,
      ...cliente,
      pagos,
      detalles: lineas.map((l) => ({ cod_articulo: l.articulo.codarticulo, cantidad: l.cantidad, precio_unitario: l.precio_unitario })),
    });

    if (r.estado === 'ok') {
      setVenta({
        tipo: tipo.nombre, numero: `${r.venta.seri_venta}-${r.venta.nume_venta}`,
        total: Number(r.venta.total_venta), vuelto: Number(r.venta.vuelto) || 0, en: Date.now(),
      });
      setAviso(null);
      descontar(lineas);
      terminar();
      return null;
    }
    if (r.estado === 'incierto') {
      carrito.cambiar({ incierta: total });
      return '';
    }
    // El servidor respondió: este intento no quedó registrado.
    if (r.estado === 'error') return r.mensaje;

    const e = r.errores;
    if (e.clave) {
      carrito.cambiar({ clave: null, incierta: null });
      setDialogo(null);
      avisarError(e.clave);
      return null;
    }
    if (e.turno) {
      setDialogo(null);
      setCarritoAbierto(false);
      setConfig((c) => ({ ...c, turno: null, cajas: undefined }));
      cargarConfig();
      avisarError('Tu turno se cerró. Abre uno nuevo para cobrar; los productos siguen guardados.');
      return null;
    }
    const camposCliente = Object.keys(e).filter((k) => k.startsWith('cliente_'));
    if (camposCliente.length) {
      setDialogo({ tipo: 'cliente', seguir: true, motivo: e[camposCliente[0]], errores: e });
      return null;
    }
    const linea = Object.keys(e).find((k) => /^detalles(\.|$)/.test(k));
    if (linea) {
      const articulo = lineas[Number(linea.split('.')[1])]?.articulo;
      setDialogo(null);
      recargar();
      avisarError(articulo ? `${articulo.nombre}: ${e[linea]}` : e[linea]);
      return null;
    }
    if (e.seri_venta || e.almacen_id) {
      cargarConfig();
      return `${e.seri_venta || e.almacen_id} Se actualizaron los datos de la caja: confirma otra vez.`;
    }
    return Object.values(e)[0] || r.mensaje || 'No se pudo registrar la venta.';
  };

  // ---- Turno ----
  const pedirCierre = async () => {
    if (lineas.length) return avisarError('Cobra o vacía la venta en curso antes de cerrar el turno.');
    try {
      const datos = await getJson('/api/caja/turno-actual');
      if (datos.turno) return setDialogo({ tipo: 'cierre', turno: datos.turno, denominaciones: datos.denominaciones });
      return cargarConfig();
    } catch {
      return avisarError('No se pudo leer el turno. Revisa la conexión e intenta otra vez.');
    }
  };

  const alCerrarTurno = (turno) => {
    setDialogo(null);
    setVenta(null);
    setAviso(null);
    setTurnoCerrado(turno);
    setConfig((c) => ({ ...c, turno: null, cajas: undefined }));
    cargarConfig();
  };

  // ---- Teclado y lector ----
  const descartarVenta = () => {
    // El Enter que confirmó puede repetirse: no debe borrar el vuelto antes de que se lea.
    if (venta && Date.now() - venta.en > 800) setVenta(null);
  };

  const tomarLectura = useTecladoGlobal({
    activo: Boolean(turnoId),
    bloqueado: Boolean(dialogo),
    busquedaRef,
    acciones: {
      F2: () => { setCarritoAbierto(false); busquedaRef.current?.focus(); busquedaRef.current?.select(); },
      F4: () => setDialogo({ tipo: 'cliente' }),
      F9: () => abrirCobro(),
      Escape: () => (carritoAbierto ? setCarritoAbierto(false) : setBusqueda('')),
      Enter: descartarVenta,
    },
  });

  const alEnter = (e) => {
    const lectura = tomarLectura(e);
    const texto = lectura ?? e.target.value;
    if (!texto.trim()) return descartarVenta();
    if (!catalogo) return avisarError('Los productos todavía están cargando. Intenta otra vez.');
    const r = resolverBusqueda(catalogo, texto, Boolean(lectura));
    if (r.tipo === 'sin_resultados') return avisarError(`Nada coincide con “${r.texto}”.`);
    setBusqueda('');
    if (r.tipo === 'codigo_desconocido') return avisarError(`Ningún producto tiene el código ${r.texto}. No se agregó nada.`);
    return agregar(r.articulo);
  };

  const listo = Boolean(catalogo && turnoId);
  useEffect(() => { if (listo && conMouse()) busquedaRef.current?.focus(); }, [listo]);

  // Funciones estables para que tocar un producto no vuelva a dibujar toda la rejilla.
  const manos = useRef({});
  manos.current = {
    agregar, editar, restar,
    sumarUno: (l) => {
      if (l.articulo.por_medida) return editar(l);
      const fallo = sumar(l.articulo, 1);
      return fallo && avisarError(fallo);
    },
  };
  const onAgregar = useCallback((a) => manos.current.agregar(a), []);
  const onEditar = useCallback((l) => manos.current.editar(l), []);
  const onRestar = useCallback((l) => manos.current.restar(l), []);
  const onSumar = useCallback((l) => manos.current.sumarUno(l), []);

  const propsCarrito = {
    tipos, tipo: tipo?.codigo, onTipo: cambiarTipo, cliente, lineas, erroresLinea, toque, total, venta,
    avisoCliente: lineas.length || carrito.tipo ? problemaCliente : null,
    onCliente: () => setDialogo({ tipo: 'cliente' }), onCerrarVenta: () => setVenta(null),
    onSumar, onRestar, onEditar, onVaciar: vaciar, onCobrar: () => abrirCobro(),
  };

  let contenido;
  if (!config) {
    contenido = errorConfig
      ? <Problema titulo="No se pudo abrir el punto de venta" detalle="Revisa la conexión y vuelve a intentarlo." onReintentar={cargarConfig} />
      : <Cargando />;
  } else if (!config.turno) {
    contenido = (
      <main className="flex min-h-0 flex-1 flex-col overflow-y-auto p-4">
        <div className="m-auto w-full max-w-xl space-y-4">
          {turnoCerrado && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-950 py-3 pl-5 pr-3 text-white" role="status">
              <p className="text-base font-semibold">Turno cerrado</p>
              <a href={`/caja/turnos/${turnoCerrado.id}/imprimir`} target="_blank" rel="noreferrer"
                className="inline-flex h-11 items-center gap-2 rounded-lg bg-white px-4 text-[15px] font-semibold text-slate-950 hover:bg-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-marca-400">
                <Printer className="h-5 w-5" /> Imprimir reporte
              </a>
            </div>
          )}
          <AperturaCaja cajas={config.cajas} onAbierto={() => { setTurnoCerrado(null); setAviso(null); cargarConfig(); }} />
        </div>
      </main>
    );
  } else if (!caja?.almacen) {
    contenido = (
      <Problema titulo="Esta caja no tiene almacén" detalle="Pide a quien administra que asigne un almacén a la caja para poder vender." onReintentar={cargarConfig} />
    );
  } else {
    contenido = (
      <main className="flex min-h-0 flex-1 flex-col md:flex-row">
        {ancho && (
          <aside aria-label="Venta en curso" className="w-[21rem] shrink-0 border-r border-slate-300 lg:w-96 xl:w-[26.25rem]">
            <Carrito {...propsCarrito} />
          </aside>
        )}
        <Catalogo
          catalogo={catalogo}
          masVendidos={masVendidos}
          error={errorCatalogo}
          onReintentar={recargar}
          cantidades={cantidades}
          venderSinStock={venderSinStock}
          busqueda={busqueda}
          onBusqueda={setBusqueda}
          busquedaRef={busquedaRef}
          onEnter={alEnter}
          onAgregar={onAgregar}
        />
        {!ancho && (
          <CarritoMovil {...propsCarrito} abierto={carritoAbierto} onAbrir={() => setCarritoAbierto(true)} onCerrar={() => setCarritoAbierto(false)} />
        )}
      </main>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <Head title="Punto de venta">
        <link head-key="figtree-negrita" rel="stylesheet" href="https://fonts.bunny.net/css?family=figtree:700,800&display=swap" />
      </Head>
      <div className="flex h-screen h-[100dvh] flex-col overflow-hidden bg-slate-100 text-base text-slate-950">
        <BarraSuperior
          empresa={empresaActual?.nombre || empresaActual?.razon_social || 'Punto de venta'}
          caja={config?.turno ? caja?.nombre : null}
          cajero={auth.user.name}
          conTurno={Boolean(config?.turno)}
          onMovimiento={() => setDialogo({ tipo: 'movimiento' })}
          onCerrarTurno={pedirCierre}
        />
        {contenido}
      </div>

      {dialogo?.tipo === 'linea' && (
        <LineaDialogo
          articulo={dialogo.articulo}
          campos={dialogo.campos}
          cantidad={dialogo.cantidad}
          precio={dialogo.precio}
          textoGuardar={dialogo.editando ? 'Guardar' : 'Agregar'}
          onGuardar={guardarLinea}
          onQuitar={dialogo.editando ? () => { quitar(dialogo); cerrarDialogo(); } : undefined}
          onCerrar={cerrarDialogo}
        />
      )}
      {dialogo?.tipo === 'cliente' && tipo && (
        <ClienteDialogo
          tipo={tipo.codigo}
          cliente={cliente}
          total={total}
          montoBoleta={config.boleta_monto_identificacion}
          motivo={dialogo.motivo}
          erroresIniciales={dialogo.errores}
          seguir={dialogo.seguir}
          onGuardar={guardarCliente}
          onCerrar={cerrarDialogo}
        />
      )}
      {dialogo?.tipo === 'cobro' && (
        <CobroDialogo
          total={total}
          comprobante={tipo.nombre}
          formas={config.formas_pago}
          incierta={carrito.incierta}
          onCobrar={cobrar}
          onCerrar={cerrarDialogo}
        />
      )}
      <MovimientoModal
        isOpen={dialogo?.tipo === 'movimiento'}
        onClose={cerrarDialogo}
        onGuardado={() => { cerrarDialogo(); avisar('Movimiento de caja registrado.'); }}
      />
      <CierreModal
        isOpen={dialogo?.tipo === 'cierre'}
        turno={dialogo?.turno}
        denominaciones={dialogo?.denominaciones}
        onClose={cerrarDialogo}
        onCerrado={alCerrarTurno}
      />
      <Aviso aviso={aviso} onCerrar={cerrarAviso} />
    </MotionConfig>
  );
}
