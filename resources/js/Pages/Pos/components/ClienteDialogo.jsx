import React, { useState } from 'react';
import { CircleAlert } from 'lucide-react';
import ClienteSection from '@/Pages/Ventas/components/ClienteSection';
import { FACTURA } from '@/Pages/Ventas/utils/venta';
import { CLIENTE_VACIO, faltaCliente } from '../utils/pos';
import Dialogo, { Boton } from './Dialogo';

// ClienteSection también vive en formularios de escritorio; aquí se lleva a tamaño táctil.
const TACTIL = [
  '[&_input]:h-12 [&_input]:text-base [&_label]:text-[15px] [&_label_span]:text-[15px] [&_legend]:text-base [&_p]:text-[15px]',
  '[&_legend+button]:min-h-11 [&_legend+button]:text-[15px]',
  "[&_[aria-label='Buscar_cliente']]:right-0.5 [&_[aria-label='Buscar_cliente']]:top-0.5 [&_[aria-label='Buscar_cliente']]:h-11 [&_[aria-label='Buscar_cliente']]:w-11",
].join(' ');

/**
 * @param motivo por qué se pide el cliente antes de cobrar (null si la cajera lo abrió)
 * @param seguir al guardar se pasa directo a cobrar
 * @param aCredito el documento es obligatorio
 */
const ClienteDialogo = ({ tipo, cliente, total, montoBoleta, motivo, erroresIniciales = {}, seguir, aCredito, onGuardar, onCerrar }) => {
  const [borrador, setBorrador] = useState(cliente);
  const [errores, setErrores] = useState(erroresIniciales);

  const cambiar = (cambios) => {
    setBorrador((b) => ({ ...b, ...cambios }));
    setErrores((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !(k in cambios))));
  };

  // El límite de la boleta solo obliga cuando se va a cobrar.
  const problema = faltaCliente(tipo, borrador, seguir ? total : 0, montoBoleta, aCredito);

  const guardar = (e) => {
    e?.preventDefault();
    e?.stopPropagation();
    if (problema) {
      setErrores({ [borrador.cliente_documento && !borrador.cliente_nombre.trim() ? 'cliente_nombre' : 'cliente_documento']: problema });
      return;
    }
    onGuardar({ ...borrador, cliente_nombre: borrador.cliente_nombre.trim() });
  };

  return (
    <Dialogo
      titulo="Cliente"
      onCerrar={onCerrar}
      ancho="sm:max-w-lg"
      onAbierto={({ contentEl } = {}) => contentEl?.querySelector('fieldset input')?.focus()}
    >
      <form
        onSubmit={guardar}
        noValidate
        className="space-y-4 p-5"
        onKeyDownCapture={(e) => {
          // Con los datos completos, Enter usa el cliente en lugar de volver a consultarlo.
          if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.currentTarget.contains(e.target)
            && borrador.cliente_documento && !problema) {
            e.stopPropagation();
            guardar(e);
          }
        }}
      >
        {motivo && (
          <p className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-[15px] font-medium text-amber-900" role="status">
            <CircleAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" /> {motivo}
          </p>
        )}
        <div className={TACTIL}>
          <ClienteSection codDocumento={tipo} cliente={borrador} errores={errores} onCambio={cambiar} obligatorio={Boolean(motivo)} />
        </div>
        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          {tipo !== FACTURA && (cliente.cliente_documento || cliente.cliente_nombre) && !motivo && (
            <Boton variante="secundario" onClick={() => onGuardar(CLIENTE_VACIO)}>Clientes varios</Boton>
          )}
          <Boton type="submit" className="flex-1">{seguir ? 'Guardar y cobrar' : 'Usar este cliente'}</Boton>
        </div>
      </form>
    </Dialogo>
  );
};

export default ClienteDialogo;
