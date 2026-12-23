import { useCallback, useState } from 'react';

/**
 * Repite un envío con el PIN de un administrador cuando el servidor lo pide.
 * `pedido` son las propiedades de PinDialogo mientras se espera el PIN, o null.
 */
export default function usePermiso() {
  const [pedido, setPedido] = useState(null);

  /**
   * @param enviar (pin | null) => Promise<respuesta de registrarVenta.js>
   * @returns la respuesta definitiva, o { estado: 'cancelado' } si se cerró sin autorizar
   */
  const pedir = useCallback(async (enviar) => {
    let pin = null;
    let motivos = [];
    try {
      for (let intento = 1; ; intento += 1) {
        const r = await enviar(pin);
        const { autorizacion, pin: rechazado } = r.errores ?? {};
        if (!autorizacion && !rechazado) return r;
        if (r.motivos.length) motivos = r.motivos;
        pin = await new Promise((resolver) => {
          setPedido({ motivos, error: rechazado ?? '', intento, enviando: false, onPin: resolver, onCerrar: () => resolver(null) });
        });
        if (pin === null) return { estado: 'cancelado' };
        setPedido((p) => ({ ...p, enviando: true }));
      }
    } finally {
      setPedido(null);
    }
  }, []);

  return { pedido, pedir };
}
