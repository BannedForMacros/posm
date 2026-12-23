// Reglas del punto de venta que no dependen de React.
import { BOLETA, FACTURA, buscarEnCatalogo, errorDocumento, formatoCantidad, formatoSoles, redondear2 } from '../../Ventas/utils/venta.js';
import { descuentoValido, mismoDescuento } from './precios.js';

export const MAS_VENDIDOS = 'mas-vendidos';
export const TODOS = 'todos';
export const SIN_FAMILIA = 'sin-familia';
export const CLIENTE_VACIO = { cliente_documento: '', cliente_nombre: '', cliente_direccion: '', cliente_fuente: 'manual' };
export const MAX_LINEAS = 200;
export const MAX_CANTIDAD = 999999;
export const MAX_PAGOS = 6;
const LIMITE_MAS_VENDIDOS = 40;
/** Con menos que esto la pantalla sale casi vacía y parece que faltan productos: se muestran todos. */
const MINIMO_MAS_VENDIDOS = 10;
/** Nadie entrega tanto de más: casi siempre es un código escaneado sobre el monto. */
const VUELTO_ABSURDO = 500;

const redondear4 = (n) => Math.round(n * 10000) / 10000;

export const tienePrecio = (precio) => Number(precio) > 0;

const UNIDADES = { KGM: 'kg', GRM: 'g', LTR: 'L', MLT: 'ml', MTR: 'm', CMT: 'cm', GLL: 'gal', ONZ: 'oz', LBR: 'lb' };
export const siglaUnidad = (art) => (art.por_medida ? UNIDADES[art.unidad] ?? art.unidad_nombre : '');

// ---- Catálogo ----

/** Familias presentes en el catálogo, en orden de código. */
export const familiasDe = (catalogo) => {
  const mapa = new Map();
  let sueltos = false;
  catalogo.forEach((a) => {
    if (a.familia) mapa.set(a.codfamilia, a.familia);
    else sueltos = true;
  });
  const familias = [...mapa].sort(([a], [b]) => (a < b ? -1 : 1)).map(([id, nombre]) => ({ id, nombre }));
  // Si nada tiene familia, el grupo "Sin familia" sería igual a "Todos".
  return sueltos && familias.length ? [...familias, { id: SIN_FAMILIA, nombre: 'Sin familia' }] : familias;
};

export const codigosMasVendidos = (catalogo) => {
  const vendidos = catalogo.filter((a) => a.vendidos > 0);
  if (vendidos.length < MINIMO_MAS_VENDIDOS) return [];
  return vendidos.sort((a, b) => b.vendidos - a.vendidos).slice(0, LIMITE_MAS_VENDIDOS).map((a) => a.codarticulo);
};

export const filtrarFamilia = (catalogo, grupo, masVendidos) => {
  if (grupo === TODOS) return catalogo;
  if (grupo === SIN_FAMILIA) return catalogo.filter((a) => !a.familia);
  if (grupo === MAS_VENDIDOS) {
    const porId = new Map(catalogo.map((a) => [a.codarticulo, a]));
    return masVendidos.map((c) => porId.get(c)).filter(Boolean);
  }
  return catalogo.filter((a) => a.codfamilia === grupo);
};

const clave = (s) => String(s ?? '').trim().toLowerCase();
// Un UPC-A es el mismo EAN-13 con un 0 delante, y cada lector lo manda a su manera.
const claveBarra = (s) => (/^\d{11,14}$/.test(clave(s)) ? clave(s).replace(/^0+/, '') : clave(s));

export const buscarExacto = (catalogo, texto) => {
  const t = clave(texto);
  if (!t) return null;
  const barra = claveBarra(t);
  return catalogo.find((a) => a.codbarra && claveBarra(a.codbarra) === barra) ?? catalogo.find((a) => clave(a.codigo) === t) ?? null;
};

/**
 * Qué hacer al pulsar Enter en la búsqueda.
 * Un código sin coincidencia exacta nunca cae en un producto parecido.
 */
export const resolverBusqueda = (catalogo, texto, esLector = false) => {
  const t = String(texto ?? '').trim();
  if (!t) return { tipo: 'vacio' };
  const exacto = buscarExacto(catalogo, t);
  if (exacto) return { tipo: 'articulo', articulo: exacto };
  if (esLector || /^\d{6,}$/.test(t)) return { tipo: 'codigo_desconocido', texto: t };
  const [primero] = buscarEnCatalogo(catalogo, t, 1);
  return primero ? { tipo: 'articulo', articulo: primero } : { tipo: 'sin_resultados', texto: t };
};

// ---- Carrito: una sola línea por artículo ----

export const nuevaLinea = (articulo, cantidad, precio = null) => ({
  articulo,
  cantidad: redondear4(cantidad),
  precio_unitario: tienePrecio(precio) ? Number(precio) : articulo.precio,
  precioEditado: tienePrecio(precio) && Number(precio) !== Number(articulo.precio),
});

export const sumarLinea = (lineas, articulo, cantidad, precio = null) => {
  const actual = lineas.find((l) => l.articulo.codarticulo === articulo.codarticulo);
  if (!actual) return [...lineas, nuevaLinea(articulo, cantidad, precio)];
  return lineas.map((l) => (l === actual ? cambiarLinea(l, { cantidad: redondear4(l.cantidad + cantidad) }) : l));
};

/**
 * Cambia una línea. La promoción que una cotización dejó fija vale para esa cantidad: si cambia,
 * se vuelven a mirar las promociones de hoy.
 */
export const cambiarLinea = (l, { cantidad = l.cantidad, precio = l.precio_unitario, descuento = l.descuento ?? null }) => {
  const nueva = {
    ...l, cantidad, precio_unitario: precio, descuento, precioEditado: precio !== Number(l.articulo.precio),
    cotizado: Boolean(l.cotizado) && precio === l.precio_unitario,
  };
  const igual = mismoDescuento(descuento, l.descuento);
  if (!l.promocion || (igual && cantidad === l.cantidad)) return nueva;
  return { ...nueva, promocion: null, descuento: igual ? null : descuento };
};

/** Motivo por el que esa cantidad no se puede vender, o null. */
export const errorStock = (articulo, cantidad, venderSinStock) => {
  if (cantidad > MAX_CANTIDAD) return 'La cantidad es demasiado grande.';
  if (venderSinStock || articulo.stock === null || cantidad <= articulo.stock) return null;
  if (articulo.stock <= 0) return `No hay stock de ${articulo.nombre}.`;
  const unidad = siglaUnidad(articulo);
  return `Solo hay ${formatoCantidad(articulo.stock)}${unidad ? ` ${unidad}` : ''} de ${articulo.nombre}.`;
};

/**
 * Pone al día las líneas con el catálogo recién leído. No cambia cantidades: si el stock ya no
 * alcanza, la línea queda marcada y la cajera decide.
 */
export const revalidarLineas = (lineas, catalogo) => {
  const porId = new Map(catalogo.map((a) => [a.codarticulo, a]));
  const avisos = [];
  const nuevas = [];
  lineas.forEach((l) => {
    const art = porId.get(l.articulo.codarticulo);
    if (!art) {
      avisos.push(`${l.articulo.nombre} ya no está a la venta y se quitó.`);
      return;
    }
    if (l.cotizado) {
      nuevas.push({ ...l, articulo: art, precioEditado: Number(l.precio_unitario) !== Number(art.precio) });
      return;
    }
    const conserva = l.precioEditado || !tienePrecio(art.precio);
    if (!conserva && Number(art.precio) !== Number(l.precio_unitario)) {
      avisos.push(`${art.nombre} ahora cuesta ${formatoSoles(art.precio)}.`);
    }
    nuevas.push({ ...l, articulo: art, precio_unitario: conserva ? l.precio_unitario : art.precio });
  });
  return { lineas: nuevas, avisos };
};

/** crypto.randomUUID no existe si se entra por http desde otra computadora de la red. */
export const nuevaClave = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');

/** Lee un carrito guardado; cualquier dato roto se descarta. */
export const leerGuardado = (texto) => {
  try {
    const g = JSON.parse(texto);
    const lineas = (Array.isArray(g?.lineas) ? g.lineas : []).filter(
      (l) => l?.articulo?.codarticulo && Number(l.cantidad) > 0 && Number.isFinite(Number(l.precio_unitario))
    );
    if (!lineas.length) return null;
    return {
      lineas: lineas.map((l) => ({ ...l, descuento: descuentoValido(l.descuento) })),
      tipo: g.tipo ?? null, cliente: { ...CLIENTE_VACIO, ...g.cliente }, incierta: Number(g.incierta) || null, clave: g.clave ?? null,
      descuento: descuentoValido(g.descuento), guardada: g.guardada?.id ? g.guardada : null,
    };
  } catch {
    return null;
  }
};

// ---- Cliente ----

/** Por qué el comprobante necesita (otros) datos del cliente, o null si puede cobrarse. */
export const faltaCliente = (tipo, cliente, total, montoBoleta, aCredito = false) => {
  const doc = cliente.cliente_documento;
  if (aCredito && !doc) return 'Para vender al crédito se necesita el DNI o RUC del cliente.';
  if (tipo === FACTURA && !doc) return 'La factura necesita el RUC del cliente.';
  const error = errorDocumento(doc, tipo);
  if (error) return error;
  if (doc && !cliente.cliente_nombre.trim()) return 'Falta el nombre o razón social del cliente.';
  if (tipo === BOLETA && !doc && total >= montoBoleta) {
    return `Las boletas desde ${formatoSoles(montoBoleta)} necesitan el DNI o RUC del cliente.`;
  }
  return null;
};

// ---- Cobro ----

/** Exacto primero y luego los billetes con los que se suele pagar ese monto. */
export const billetesRapidos = (monto) => {
  const exacto = redondear2(monto);
  if (!(exacto > 0)) return [];
  const opciones = [10, 20, 50, 100, 200, ...[10, 50, 100].map((b) => Math.ceil(exacto / b) * b)];
  return [exacto, ...[...new Set(opciones)].filter((v) => v > exacto).sort((a, b) => a - b).slice(0, 5)];
};

export const vueltoAbsurdo = (vuelto) => vuelto >= VUELTO_ABSURDO;

let siguientePago = 1;
export const crearPago = (formaId, monto = '') => ({ id: siguientePago++, forma_pago_id: formaId, monto, referencia: '' });

/**
 * Tocar una forma de pago. Con algo pendiente, la nueva forma toma lo que falta; si ya estaba
 * todo cubierto, se cambia la forma con la que se paga.
 */
export const elegirForma = (pagos, activoId, forma, falta) => {
  const activo = pagos.find((p) => p.id === activoId) ?? pagos[0];
  const misma = Number(activo.forma_pago_id) === Number(forma.id);
  if (falta > 0) {
    const existente = pagos.find((p) => Number(p.forma_pago_id) === Number(forma.id));
    // Dos tarjetas son dos pagos; dos veces efectivo (o crédito) es el mismo.
    if ((existente && (forma.efectivo || forma.credito)) || pagos.length >= MAX_PAGOS) return { pagos, activoId: existente?.id ?? activo.id };
    const nuevo = crearPago(forma.id, falta.toFixed(2));
    return { pagos: [...pagos.filter((p) => Number(p.monto) > 0), nuevo], activoId: nuevo.id };
  }
  if (misma) return { pagos, activoId: activo.id };
  if (pagos.length === 1) return { pagos: [{ ...activo, forma_pago_id: forma.id, monto: '', referencia: '' }], activoId: activo.id };
  return { pagos: pagos.map((p) => (p === activo ? { ...p, forma_pago_id: forma.id, referencia: '' } : p)), activoId: activo.id };
};

export const quitarPago = (pagos, id) => {
  const quedan = pagos.filter((p) => p.id !== id);
  return quedan.length === 1 ? [{ ...quedan[0], monto: '' }] : quedan;
};

/** 'AAAA-MM-DD' más unos días, sin que la zona horaria corra la fecha. */
export const sumarDias = (iso, dias) => {
  const [a, m, d] = String(iso).split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
};

// ---- Teclado en pantalla ----

/** Aplica una tecla al valor; con `reemplazar` la primera tecla borra lo que había. */
export const aplicarTecla = (valor, tecla, reemplazar) => {
  if (tecla === 'borrar') return reemplazar ? '' : valor.slice(0, -1);
  const base = reemplazar ? '' : valor;
  if (tecla === '.') return base.includes('.') ? base : `${base || '0'}.`;
  return base === '0' ? tecla : base + tecla;
};
