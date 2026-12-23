// Cálculos de la compra que se muestran en pantalla. El servidor guarda lo que se envía.
import { confirmar } from '@/Components/kit/mensajes';
import { redondear } from '@/Pages/Caja/utils/caja';

export const NOTA_CREDITO = 5; // tipo_documento.id

export const comprobante = (c) => [c?.num_serie, c?.num_documento].filter(Boolean).join('-') || 'Sin número';

export const subtotal = (linea) => redondear((Number(linea.cantidad) || 0) * (Number(linea.precio_unitario) || 0));

export const totales = (lineas) => ({
  unidades: Math.round(lineas.reduce((a, l) => a + (Number(l.cantidad) || 0), 0) * 10000) / 10000,
  total: redondear(lineas.reduce((a, l) => a + (Number(l.cantidad) || 0) * (Number(l.precio_unitario) || 0), 0)),
});

/**
 * Envía el cambio; si dejaría stock en negativo (ya se vendió parte), pregunta y repite con permiso.
 * @param enviar (permitir_negativo) => promesa de pedir()
 * @returns la respuesta, o null si la persona prefirió no seguir
 */
export const conPermisoDeStock = async (enviar, { confirmar: boton, titulo = 'Ya vendiste parte de esta mercadería' }) => {
  const r = await enviar(false);
  if (r.ok || !r.errores.stock_negativo) return r;
  const seguir = await confirmar({ titulo, texto: `${r.errores.stock_negativo}\n\nSi sigues, el stock quedará en negativo hasta que lo repongas.`, confirmar: boton });
  return seguir ? enviar(true) : null;
};

const mes = (fecha) => fecha.toLocaleDateString('es-PE', { month: 'long' }).toLowerCase();
const claveMes = (fecha) => `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}`;

/** Lo comprado este mes y el anterior. Las notas de crédito no son compras: se cuentan aparte. */
export const resumenMeses = (compras, hoy = new Date()) => [0, 1].map((atras) => {
  const fecha = new Date(hoy.getFullYear(), hoy.getMonth() - atras, 1);
  const delMes = compras.filter((c) => String(c.fecha).startsWith(claveMes(fecha)));
  const compradas = delMes.filter((c) => Number(c.tipo_documento) !== NOTA_CREDITO);
  return {
    clave: claveMes(fecha), nombre: mes(fecha), cuantas: compradas.length, notas: delMes.length - compradas.length,
    total: redondear(compradas.reduce((a, c) => a + Number(c.valor_compra || 0), 0)),
  };
});
