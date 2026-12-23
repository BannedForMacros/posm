// Punto de venta a pantalla completa.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Head, usePage } from '@inertiajs/react';
import { MotionConfig } from 'framer-motion';
import { Printer, RefreshCw, TriangleAlert } from 'lucide-react';
import AperturaCaja from '@/Pages/Caja/components/AperturaCaja';
import CierreModal from '@/Pages/Caja/components/CierreModal';
import MovimientoModal from '@/Pages/Caja/components/MovimientoModal';
import { quedoAbierto } from '@/Pages/Caja/utils/caja';
import Aviso from './components/Aviso';
import BarraSuperior from './components/BarraSuperior';
import Carrito from './components/Carrito';
import CarritoMovil from './components/CarritoMovil';
import CarritoOcupado from './components/CarritoOcupado';
import Catalogo from './components/Catalogo';
import ClienteDialogo from './components/ClienteDialogo';
import CobroDialogo from './components/CobroDialogo';
import DescuentoDialogo from './components/DescuentoDialogo';
import { Boton } from './components/Dialogo';
import GuardadasDialogo from './components/GuardadasDialogo';
import GuardarDialogo from './components/GuardarDialogo';
import LineaDialogo from './components/LineaDialogo';
import PinDialogo from './components/PinDialogo';
import TurnoViejo from './components/TurnoViejo';
import useCarrito from './hooks/useCarrito';
import useCatalogo from './hooks/useCatalogo';
import useEnEspera from './hooks/useEnEspera';
import useEsAncho from './hooks/useEsAncho';
import usePermiso from './hooks/usePermiso';
import useTecladoGlobal from './hooks/useTecladoGlobal';
import { MAX_LINEAS, nuevaClave, errorStock, faltaCliente, resolverBusqueda, tienePrecio } from './utils/pos';
import { COTIZACION, ESPERA, abrirGuardada, contenidoDe, detallesDe, nombreGuardada } from './utils/guardadas';
import { abrirCotizacion, esCelular, imprimirTicket } from './utils/imprimir';
import { calcularCarrito } from './utils/precios';
import { descartarGuardada, getJson, guardarGuardada, leerGuardada, registrarVenta } from './utils/registrarVenta';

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
  const [dialogo, setDialogo] = useState(null); // { tipo: 'linea'|'descuento'|'cliente'|'cobro'|'guardar'|'guardadas'|'ocupado'|'movimiento'|'cierre', ... }
  const [aviso, setAviso] = useState(null);
  const [venta, setVenta] = useState(null); // última venta registrada, hasta que empieza la siguiente
  const [ultima, setUltima] = useState(null); // la misma, para reimprimir su ticket mientras se atiende otra
  const [novedades, setNovedades] = useState([]); // cambios de precio que llegaron con el cobro abierto
  const [busqueda, setBusqueda] = useState('');
  const [toque, setToque] = useState(null);
  const [carritoAbierto, setCarritoAbierto] = useState(false);
  const busquedaRef = useRef(null);

  const cerrarAviso = useCallback(() => setAviso(null), []);
  const cerrarDialogo = useCallback(() => setDialogo(null), []);
  const avisar = useCallback((texto, opciones = {}) => setAviso({ id: siguienteAviso++, texto, ...opciones }), []);
  const avisarError = useCallback((texto) => avisar(texto, { error: true }), [avisar]);

  // ---- Datos de la caja ----
  /** @returns true si se pudo leer */
  const cargarConfig = useCallback(async () => {
    setErrorConfig(false);
    try {
      setConfig(await getJson('/api/ventas/configuracion'));
      return true;
    } catch {
      setErrorConfig(true);
      return false;
    }
  }, []);
  useEffect(() => { cargarConfig(); }, [cargarConfig]);

  const caja = config?.caja;
  const turnoId = config ? config.turno?.id ?? null : undefined;
  const venderSinStock = Boolean(caja?.vender_sin_stock);
  const [sigueCon, setSigueCon] = useState(null); // turno de otro día con el que se eligió seguir
  const turnoViejo = Boolean(turnoId) && sigueCon !== turnoId && quedoAbierto(config.turno.abierto_en);
  const { catalogo, masVendidos, error: errorCatalogo, recargar, descontar } = useCatalogo({
    turnoId, almacenId: caja?.almacen?.id, listaId: caja?.lista_precios?.id,
  });
  const carrito = useCarrito({
    turnoId,
    clavePendiente: `pos:carrito:pendiente:${empresaActual?.id}:${auth.user.id}`,
    catalogo,
    onAvisos: (avisos) => (dialogo?.tipo === 'cobro' ? setNovedades(avisos) : avisarError(avisos.join(' '))),
  });
  const { lineas, cliente, guardada } = carrito;
  const enEspera = useEnEspera(Boolean(turnoId));
  const permiso = usePermiso();

  // ---- Derivados ----
  const tipos = config?.tipos ?? [];
  const conSerie = tipos.filter((t) => t.serie);
  const tipo = conSerie.find((t) => t.codigo === carrito.tipo)
    ?? conSerie.find((t) => t.codigo === caja?.comprobante_defecto) ?? conSerie[0] ?? null;
  const promociones = config?.promociones;
  const calculo = useMemo(() => calcularCarrito(lineas, carrito.descuento, promociones), [lineas, carrito.descuento, promociones]);
  const { total } = calculo;
  const tope = config?.administra ? null : Number(caja?.descuento_maximo) || 0;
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
    tipo: 'linea', articulo: linea.articulo, campos: ['cantidad', 'precio'], cantidad: linea.cantidad, precio: linea.precio_unitario, linea,
  });

  const guardarLinea = (cambios) => {
    const { articulo, linea } = dialogo;
    const fallo = linea ? errorStock(articulo, cambios.cantidad, venderSinStock) : sumar(articulo, cambios.cantidad, cambios.precio);
    if (fallo) return fallo;
    if (linea) {
      carrito.fijar(articulo.codarticulo, cambios);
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
  const vaciar = () => deshacible(
    guardada ? `Se vació la venta. ${nombreGuardada(guardada)} sigue guardada.` : 'Se vació la venta.', () => carrito.vaciar()
  );

  const restar = (linea) => {
    if (linea.cantidad <= 1) quitar(linea);
    else if (linea.articulo.por_medida) editar(linea);
    else {
      carrito.fijar(linea.articulo.codarticulo, { cantidad: Math.round((linea.cantidad - 1) * 10000) / 10000 });
      setAviso(null);
    }
  };

  const abrirDescuento = () => {
    if (!lineas.length) return avisarError('Agrega un producto para hacer un descuento.');
    setAviso(null);
    return setDialogo({ tipo: 'descuento' });
  };
  const guardarDescuento = (descuento) => {
    carrito.cambiar({ descuento });
    cerrarDialogo();
  };

  // ---- Comprobante, cliente y cobro ----
  const cambiarTipo = (t) => {
    if (t.serie) carrito.cambiar({ tipo: t.codigo });
    else avisarError(`Esta caja no tiene serie de ${t.nombre.toLowerCase()}. Pide a quien administra que la configure.`);
  };

  const abrirCobro = (clienteNuevo = cliente, borrador = undefined) => {
    if (!lineas.length) return avisarError('Agrega un producto para cobrar.');
    if (!tipo) return avisarError('Esta caja no tiene series para emitir comprobantes. Pide a quien administra que las configure.');
    const mala = lineas.find((l) => erroresLinea.has(l.articulo.codarticulo));
    if (mala) {
      marcar(mala.articulo.codarticulo);
      return avisarError(erroresLinea.get(mala.articulo.codarticulo));
    }
    if (calculo.bruto <= 0) return avisarError('El total es S/ 0.00. Revisa los precios y las cantidades.');
    setAviso(null);
    setNovedades([]);
    const motivo = faltaCliente(tipo.codigo, clienteNuevo, total, config.boleta_monto_identificacion);
    return setDialogo(motivo ? { tipo: 'cliente', motivo, seguir: true, borrador } : { tipo: 'cobro', borrador });
  };

  const guardarCliente = (nuevo) => {
    carrito.cambiar({ cliente: nuevo });
    if (dialogo.seguir) abrirCobro(nuevo, dialogo.borrador);
    else cerrarDialogo();
  };

  const soltarFoco = () => requestAnimationFrame(() => {
    if (conMouse()) busquedaRef.current?.focus();
    else document.activeElement?.blur?.();
  });

  /** Deja la caja lista para el siguiente cliente. */
  const terminar = () => {
    carrito.vaciar();
    setDialogo(null);
    setCarritoAbierto(false);
    setBusqueda('');
    enEspera.refrescar();
    soltarFoco();
  };

  const imprimir = (v, copia) => imprimirTicket(v, {
    ancho: caja?.ancho_ticket,
    copia,
    // Al imprimir, el navegador puede dejar el foco en el ticket: el lector debe seguir escribiendo en la búsqueda.
    alCargar: () => { if (document.activeElement?.tagName === 'IFRAME') soltarFoco(); },
    alFallar: () => avisarError(`No se pudo imprimir el ticket ${v.serie}-${v.numero}. Inténtalo otra vez desde la venta.`),
  });

  const cobrar = async (pagos, vence, borrador) => {
    const clave = carrito.actual.current.clave ?? nuevaClave();
    carrito.cambiar({ clave });
    setNovedades([]);
    const r = await permiso.pedir((pin) => registrarVenta({
      clave,
      cod_documento: tipo.codigo,
      seri_venta: tipo.serie,
      almacen_id: caja.almacen.id,
      ...cliente,
      pagos,
      detalles: detallesDe(lineas, calculo),
      descuento_global: calculo.descuentoGlobal,
      total_esperado: total,
      credito_vence: vence,
      venta_guardada_id: guardada?.id ?? null,
      pin,
    }));

    if (r.estado === 'ok') {
      // En el celular abriría otra pestaña encima de la siguiente venta: ahí se imprime con el botón.
      const impresa = Boolean(caja.imprimir_ticket) && !esCelular();
      const registrada = {
        tipo: tipo.nombre, cod_documento: r.venta.cod_documento ?? tipo.codigo, serie: r.venta.seri_venta, numero: r.venta.nume_venta,
        total: Number(r.venta.total_venta), descuento: Number(r.venta.descuento) || 0, vuelto: Number(r.venta.vuelto) || 0,
        credito: Number(r.venta.credito) || 0, cliente: cliente.cliente_nombre, vence, impresa, en: Date.now(),
      };
      setVenta(registrada);
      setUltima(registrada);
      setAviso(null);
      descontar(lineas);
      terminar();
      recargar();
      if (impresa) imprimir(registrada, false);
      return null;
    }
    if (r.estado === 'cancelado') return ''; // cerró el permiso: el cobro sigue como estaba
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
      setDialogo({ tipo: 'cliente', seguir: true, aCredito: Boolean(vence), motivo: e[camposCliente[0]], errores: e, borrador });
      return null;
    }
    if (e.venta_guardada_id) {
      // Se cobró o se descartó en otra caja: los productos quedan, pero ya son una venta aparte.
      carrito.cambiar({ guardada: null });
      setDialogo(null);
      enEspera.refrescar();
      avisarError(`${e.venta_guardada_id} Si igual quieres cobrar estos productos, cobra de nuevo.`);
      return null;
    }
    const precio = Object.keys(e).find((k) => /^detalles\.\d+\.precio_unitario$/.test(k));
    if (e.total || precio) {
      const [productos, datos] = await Promise.all([recargar(), cargarConfig()]);
      return productos && datos
        ? `${e.total || 'Cambió el total.'} Díselo al cliente y confirma otra vez.`
        : 'Cambiaron los precios y no se pudieron actualizar. Revisa la conexión y confirma otra vez.';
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

  // ---- Ventas en espera y cotizaciones ----
  const abrirGuardar = (tipoGuardada) => {
    // Un cobro sin respuesta pudo quedar registrado: guardarlo aparte lo cobraría dos veces.
    if (carrito.incierta) return avisarError('El último cobro quedó sin respuesta. Confírmalo antes de guardar la venta.');
    setAviso(null);
    return setDialogo({ tipo: 'guardar', guardar: guardada?.tipo === COTIZACION ? COTIZACION : tipoGuardada });
  };
  const abrirEspera = () => (lineas.length ? abrirGuardar(ESPERA) : setDialogo({ tipo: 'guardadas' }));

  /** Guarda el carrito. @returns {{ fallo: string|null, nueva?: object }} */
  const guardarCarrito = async (tipoGuardada, { nombre, vence }) => {
    const cuerpo = {
      tipo: tipoGuardada, nombre, vence, total, contenido: contenidoDe({ tipo: tipo?.codigo ?? null, cliente, lineas }, calculo),
    };
    const misma = guardada?.tipo === tipoGuardada ? guardada.id : null;
    let r = await permiso.pedir((pin) => guardarGuardada(misma, { ...cuerpo, pin }));
    // Otra caja la cobró o la descartó mientras tanto: esta queda como una nueva.
    if (misma && (r.estado === 'no_existe' || r.errores?.general)) r = await permiso.pedir((pin) => guardarGuardada(null, { ...cuerpo, pin }));
    if (r.estado === 'cancelado') return { fallo: '' };
    if (r.estado !== 'ok') return { fallo: Object.values(r.errores ?? {})[0] || r.mensaje || 'No se pudo guardar la venta.' };
    // La espera que se convirtió en cotización ya no hace falta.
    if (guardada && !misma) await descartarGuardada(guardada.id);
    return { fallo: null, nueva: r.datos.guardada };
  };

  const guardar = async (datos) => {
    const { fallo, nueva } = await guardarCarrito(dialogo.guardar, datos);
    if (fallo !== null) return fallo;
    setVenta(null);
    terminar();
    if (nueva.tipo === COTIZACION) {
      const imprimirla = () => abrirCotizacion(nueva.id);
      const abierta = imprimirla();
      avisar(`Cotización ${nueva.numero} guardada.`, abierta ? {} : { accion: { texto: 'Imprimir', alTocar: imprimirla } });
    } else {
      avisar(`${nombreGuardada(nueva)} quedó en espera.`);
    }
    return null;
  };

  /** Pasa una venta guardada al carrito, que ya no tiene nada que perder. */
  const cargarGuardada = async (item) => {
    if (!catalogo) return 'Los productos todavía están cargando. Intenta otra vez.';
    const r = await leerGuardada(item.id);
    if (r.estado === 'no_existe') {
      enEspera.refrescar();
      return `${nombreGuardada(item)} ya se cobró o se descartó en otra caja.`;
    }
    if (r.estado !== 'ok') return r.mensaje;
    const { estado, avisos } = abrirGuardada(r.datos, catalogo);
    if (!estado.lineas.length) return 'Ninguno de sus productos sigue a la venta.';
    carrito.cambiar(estado);
    setVenta(null);
    setBusqueda('');
    setDialogo(null);
    if (!ancho) setCarritoAbierto(true);
    soltarFoco();
    if (r.datos.vencida) avisos.unshift('La cotización venció: se abrió con los precios de hoy.');
    if (avisos.length) avisarError(avisos.join(' '));
    else setAviso(null);
    return null;
  };

  const retomar = (item) => {
    if (!lineas.length) return cargarGuardada(item);
    if (carrito.incierta) return Promise.resolve('El último cobro quedó sin respuesta. Confírmalo antes de abrir otra venta.');
    setDialogo({ tipo: 'ocupado', item });
    return Promise.resolve(null);
  };

  const seguirRetomando = async (conservar) => {
    if (conservar) {
      const { fallo } = await guardarCarrito(guardada?.tipo ?? ESPERA, {
        nombre: guardada?.nombre ?? (cliente.cliente_nombre || null), vence: guardada?.vencida ? null : guardada?.vence ?? null,
      });
      if (fallo !== null) return fallo;
      carrito.vaciar();
      enEspera.refrescar();
    }
    const fallo = await cargarGuardada(dialogo.item);
    if (!fallo || !conservar) return fallo;
    // La venta que estaba en el carrito ya quedó en espera: no hay nada más que decidir aquí.
    setDialogo({ tipo: 'guardadas' });
    avisarError(fallo);
    return null;
  };

  // Al actualizar los precios puede no quedar ningún producto a la venta: no hay nada que cobrar.
  useEffect(() => {
    if (!lineas.length) setDialogo((d) => (d?.tipo === 'cobro' ? null : d));
  }, [lineas.length]);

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
    bloqueado: Boolean(dialogo) || turnoViejo,
    busquedaRef,
    acciones: {
      F2: () => { setCarritoAbierto(false); busquedaRef.current?.focus(); busquedaRef.current?.select(); },
      F4: () => setDialogo({ tipo: 'cliente' }),
      F6: abrirDescuento,
      F8: abrirEspera,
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
    tipos, tipo: tipo?.codigo, onTipo: cambiarTipo, cliente, lineas, calculo, descuento: carrito.descuento, guardada, erroresLinea, toque, venta,
    avisoCliente: lineas.length || carrito.tipo ? problemaCliente : null,
    onCliente: () => setDialogo({ tipo: 'cliente' }), onCerrarVenta: () => setVenta(null),
    onSumar, onRestar, onEditar, onDescuento: abrirDescuento, onEspera: abrirEspera, onCotizacion: () => abrirGuardar(COTIZACION),
    onImprimir: () => imprimir(venta, venta.impresa), onReimprimir: ultima && (lineas.length || !venta) ? () => imprimir(ultima, true) : null,
    onVaciar: vaciar, onCobrar: () => abrirCobro(),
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
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-tinta-950 py-3 pl-5 pr-3 text-white" role="status">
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
      <Head title="Punto de venta" />
      <div className="flex h-screen h-[100dvh] flex-col overflow-hidden bg-slate-100 text-base text-slate-950">
        <BarraSuperior
          empresa={empresaActual?.nombre || empresaActual?.razon_social || 'Punto de venta'}
          caja={config?.turno ? caja?.nombre : null}
          cajero={auth.user.name}
          conTurno={Boolean(config?.turno)}
          enEspera={enEspera.cantidad}
          onGuardadas={() => setDialogo({ tipo: 'guardadas' })}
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
          linea={dialogo.linea}
          promociones={promociones}
          tope={tope}
          precioLibre={tope === null || Boolean(caja?.permite_cambiar_precio)}
          onGuardar={guardarLinea}
          onQuitar={dialogo.linea ? () => { quitar(dialogo.linea); cerrarDialogo(); } : undefined}
          onCerrar={cerrarDialogo}
        />
      )}
      {dialogo?.tipo === 'descuento' && (
        <DescuentoDialogo
          descuento={carrito.descuento}
          calcular={(d) => calcularCarrito(lineas, d, promociones)}
          tope={tope}
          onGuardar={guardarDescuento}
          onCerrar={cerrarDialogo}
        />
      )}
      {dialogo?.tipo === 'guardar' && (
        <GuardarDialogo
          tipo={dialogo.guardar}
          guardada={guardada?.tipo === dialogo.guardar ? guardada : null}
          nombreInicial={guardada?.nombre || cliente.cliente_nombre}
          total={total}
          hoy={config.fecha}
          onGuardar={guardar}
          onCerrar={cerrarDialogo}
        />
      )}
      {dialogo?.tipo === 'guardadas' && (
        <GuardadasDialogo abiertaId={guardada?.id} onAbrir={retomar} onCambio={enEspera.refrescar} onCerrar={() => { cerrarDialogo(); soltarFoco(); }} />
      )}
      {dialogo?.tipo === 'ocupado' && (
        <CarritoOcupado guardada={dialogo.item} total={total} productos={lineas.length} onSeguir={seguirRetomando} onCerrar={() => setDialogo({ tipo: 'guardadas' })} />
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
          aCredito={dialogo.aCredito}
          onGuardar={guardarCliente}
          onCerrar={cerrarDialogo}
        />
      )}
      {dialogo?.tipo === 'cobro' && (
        <CobroDialogo
          total={total}
          ahorro={calculo.descuento}
          comprobante={tipo.nombre}
          formas={config.formas_pago}
          cliente={cliente}
          hoy={config.fecha}
          borrador={dialogo.borrador}
          novedades={novedades}
          incierta={carrito.incierta}
          onCobrar={cobrar}
          onPedirCliente={(borrador) => setDialogo({
            tipo: 'cliente', seguir: true, aCredito: true, motivo: 'Para vender al crédito se necesita el DNI o RUC del cliente.', borrador,
          })}
          onCerrar={cerrarDialogo}
        />
      )}
      {turnoViejo && !dialogo && (
        <TurnoViejo abiertoEn={config.turno.abierto_en} onSeguir={() => setSigueCon(turnoId)} onCerrarTurno={() => { setSigueCon(turnoId); pedirCierre(); }} />
      )}
      {permiso.pedido && <PinDialogo {...permiso.pedido} />}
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
