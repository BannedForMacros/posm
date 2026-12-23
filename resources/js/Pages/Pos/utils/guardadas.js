// Ventas en espera y cotizaciones: del carrito al servidor y de vuelta.
import { formatoSoles } from '../../Ventas/utils/venta.js';
import { CLIENTE_VACIO, tienePrecio } from './pos.js';
import { SOLES, descuentoValido } from './precios.js';

export const ESPERA = 'espera';
export const COTIZACION = 'cotizacion';

export const nombreGuardada = (g) => {
  if (g.tipo === COTIZACION) return `Cotización ${g.numero}${g.nombre ? `, ${g.nombre}` : ''}`;
  return g.nombre || 'Venta sin nombre';
};

/** El detalle va igual en la venta y en lo guardado; los descuentos, siempre en soles. */
export const detallesDe = (lineas, calculo) => lineas.map((l, i) => ({
  cod_articulo: l.articulo.codarticulo,
  cantidad: l.cantidad,
  precio_unitario: l.precio_unitario,
  precio_editado: Boolean(l.precioEditado),
  descuento: calculo.lineas[i].descuentoLinea,
}));

export const contenidoDe = ({ tipo, cliente, lineas }, calculo) => ({
  tipo,
  cliente,
  lineas: detallesDe(lineas, calculo).map((d, i) => ({ ...d, nombre: lineas[i].articulo.nombre })),
  descuento_global: calculo.descuentoGlobal,
});

const enSoles = (valor) => descuentoValido({ tipo: SOLES, valor });

/**
 * Carrito listo para seguir la venta guardada. Una cotización vigente conserva sus precios; lo
 * demás se pone a los precios de hoy, salvo los que la cajera escribió.
 * @returns {{ estado: object, avisos: string[] }}
 */
export const abrirGuardada = ({ contenido, ...guardada }, catalogo) => {
  const porId = new Map(catalogo.map((a) => [Number(a.codarticulo), a]));
  const vigente = guardada.tipo === COTIZACION && !guardada.vencida;
  const avisos = [];
  const lineas = [];
  contenido.lineas.forEach((l) => {
    const articulo = porId.get(Number(l.cod_articulo));
    if (!articulo) {
      avisos.push(`${l.nombre} ya no está a la venta y no se agregó.`);
      return;
    }
    const guardado = Number(l.precio_unitario);
    const precio = vigente || l.precio_editado || !tienePrecio(articulo.precio) ? guardado : Number(articulo.precio);
    if (precio !== guardado) avisos.push(`${articulo.nombre} ahora cuesta ${formatoSoles(precio)}.`);
    lineas.push({
      articulo,
      cantidad: Number(l.cantidad),
      precio_unitario: precio,
      precioEditado: precio !== Number(articulo.precio),
      cotizado: vigente,
      // La promoción que quedó fija al cotizar vence con la cotización.
      promocion: vigente ? l.promocion ?? null : null,
      descuento: !vigente && l.promocion ? null : enSoles(l.descuento),
    });
  });
  const cliente = Object.fromEntries(Object.entries(CLIENTE_VACIO).map(([k, v]) => [k, contenido.cliente?.[k] ?? v]));
  return {
    avisos,
    estado: {
      lineas, cliente, tipo: contenido.tipo ?? null, descuento: enSoles(contenido.descuento_global),
      guardada: { id: guardada.id, tipo: guardada.tipo, numero: guardada.numero, nombre: guardada.nombre, vence: guardada.vence, vencida: guardada.vencida },
      incierta: null, clave: null,
    },
  };
};
