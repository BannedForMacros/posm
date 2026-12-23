// Promociones, descuentos y total de la venta, en céntimos. Gemelo de app/Support/DescuentosVenta.php:
// los dos se prueban con tests/fixtures/totales.json y deben dar lo mismo al céntimo.

export const PORCENTAJE = '%';
export const SOLES = 'S/';

/** Soles a céntimos. El redondeo previo a 6 decimales quita el ruido binario (1.005 → 100.5). */
export const centimos = (soles) => Math.round(Number(((Number(soles) || 0) * 100).toFixed(6)));

const porcentajeDe = (bruto, porcentaje) => centimos(((bruto / 100) * Number(porcentaje)) / 100);

const APLICA = {
  todo: () => true,
  familia: (p, l) => l.codfamilia != null && String(p.codfamilia) === String(l.codfamilia),
  articulo: (p, l) => Number(p.codarticulo) === Number(l.cod_articulo),
};

const DESCUENTO = {
  porcentaje: (p, l, bruto) => porcentajeDe(bruto, p.valor),
  precio: (p, l, bruto) => bruto - centimos(Number(l.cantidad) * Number(p.valor)),
  por_cantidad: (p, l, bruto) => (Number(l.cantidad) >= Number(p.desde) ? porcentajeDe(bruto, p.valor) : 0),
  lleva_paga: (p, l) => (Number.isInteger(Number(l.cantidad))
    ? centimos(Math.floor(Number(l.cantidad) / p.lleva) * (p.lleva - p.paga) * Number(l.precio)) : 0),
};

/** La que más descuenta; en empate, la más antigua. */
const mejorPromocion = (linea, bruto, promociones) => {
  let mejor = { promo: 0, promocion: null };
  promociones.forEach((p) => {
    if (!APLICA[p.alcance]?.(p, linea)) return;
    const promo = Math.min(bruto, Math.max(0, DESCUENTO[p.tipo]?.(p, linea, bruto) ?? 0));
    if (promo > mejor.promo) mejor = { promo, promocion: p.nombre };
  });
  return mejor;
};

/** Reparte céntimos en proporción a los pesos, por resto mayor; en empate, la primera línea. */
const repartir = (monto, pesos) => {
  const total = pesos.reduce((a, p) => a + p, 0);
  if (!monto || !total) return pesos.map(() => 0);
  // El producto de dos montos en céntimos puede no caber en un número normal.
  const productos = pesos.map((p) => BigInt(monto) * BigInt(p));
  const partes = productos.map((x) => Number(x / BigInt(total)));
  const restos = productos.map((x) => Number(x % BigInt(total)));
  const faltan = monto - partes.reduce((a, p) => a + p, 0);
  pesos.map((_, i) => i).sort((a, b) => restos[b] - restos[a] || a - b).slice(0, faltan).forEach((i) => { partes[i] += 1; });
  return partes;
};

/**
 * @param lineas          [{ cod_articulo, codfamilia, cantidad, precio, descuento }] descuento manual, en soles
 * @param descuentoGlobal soles
 * @param promociones     las vigentes
 * @returns {{ lineas: { bruto, promocion, descuentoPromocion, descuentoLinea, descuentoManual, descuento, subtotal, neto }[],
 *   bruto, subtotal, descuentoGlobal, descuento, total }} en soles. `subtotal` es antes del descuento global.
 */
export const calcularVenta = (lineas, descuentoGlobal = 0, promociones = []) => {
  const orden = [...promociones].sort((a, b) => a.id - b.id);
  const filas = lineas.map((l) => {
    const bruto = centimos(Number(l.cantidad) * Number(l.precio));
    const manual = Math.min(bruto, Math.max(0, centimos(l.descuento)));
    const { promo, promocion } = manual > 0 ? { promo: 0, promocion: null } : mejorPromocion(l, bruto, orden);
    return { bruto, manual, promo, promocion, subtotal: bruto - manual - promo };
  });
  const sumar = (campo) => filas.reduce((a, f) => a + f[campo], 0);
  const base = sumar('subtotal');
  const global = Math.min(base, Math.max(0, centimos(descuentoGlobal)));
  const partes = repartir(global, filas.map((f) => f.subtotal));
  return {
    lineas: filas.map((f, i) => ({
      bruto: f.bruto / 100,
      promocion: f.promocion,
      descuentoPromocion: f.promo / 100,
      descuentoLinea: f.manual / 100,
      descuentoManual: (f.manual + partes[i]) / 100,
      descuento: (f.promo + f.manual + partes[i]) / 100,
      subtotal: f.subtotal / 100,
      neto: (f.subtotal - partes[i]) / 100,
    })),
    bruto: sumar('bruto') / 100,
    subtotal: base / 100,
    descuentoGlobal: global / 100,
    descuento: (sumar('bruto') - base + global) / 100,
    total: (base - global) / 100,
  };
};

// ---- Del carrito al cálculo ----
// En el carrito un descuento es { tipo: '%' | 'S/', valor }: un 10 % sigue siendo 10 % si cambia la cantidad.

export const descuentoValido = (d) =>
  ([PORCENTAJE, SOLES].includes(d?.tipo) && Number(d.valor) > 0 ? { tipo: d.tipo, valor: Number(d.valor) } : null);

export const mismoDescuento = (a, b) => (a?.tipo ?? null) === (b?.tipo ?? null) && Number(a?.valor ?? 0) === Number(b?.valor ?? 0);

/** Soles que representa un descuento sobre un monto, sin pasarse de él. */
export const descuentoEnSoles = (descuento, monto) => {
  if (!descuento) return 0;
  const base = centimos(monto);
  return Math.min(base, descuento.tipo === PORCENTAJE ? porcentajeDe(base, descuento.valor) : centimos(descuento.valor)) / 100;
};

export const calcularCarrito = (lineas, descuento, promociones = []) => {
  const filas = lineas.map((l) => ({
    cod_articulo: l.articulo.codarticulo,
    codfamilia: l.articulo.codfamilia,
    cantidad: l.cantidad,
    precio: l.precio_unitario,
    descuento: descuentoEnSoles(l.descuento, centimos(l.cantidad * l.precio_unitario) / 100),
  }));
  const sinGlobal = calcularVenta(filas, 0, promociones);
  return descuento ? calcularVenta(filas, descuentoEnSoles(descuento, sinGlobal.total), promociones) : sinGlobal;
};

/** ¿Algún descuento manual pasa del tope de la caja? Misma cuenta que ReglasVenta, con su céntimo de gracia. */
export const pasaDelTope = (calculo, tope) => calculo.lineas.some((l) => {
  const permitido = tope > 0 ? centimos(((l.bruto - l.descuentoPromocion) * tope) / 100) + 1 : 0;
  return centimos(l.descuentoManual) > permitido;
});
