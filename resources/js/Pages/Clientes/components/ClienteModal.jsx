// Registrar/editar cliente. Al escribir el DNI/RUC se consultan sus datos en SUNAT/RENIEC.
// Lo usan el mantenedor de clientes y "Nueva venta".
import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, LoaderCircle, Search } from 'lucide-react';
import { AvisoError, Boton, BotonIcono, Campo, Modal, claseInput as clase } from '@/Components/kit';
import { erroresDeServidor } from '@/Pages/ArticuloManage/utils/articulo';
import { errorDocumento, formatoSoles, limpiarDocumento, rucValido } from '@/Pages/Ventas/utils/venta';
import { InputMonto } from '@/Pages/Caja/components/comunes';
import { escribirMonto, leerMonto } from '@/Pages/Caja/utils/caja';

const VACIO = { numero_documento: '', razon_social: '', direccion: '', correo: '', telefono: '', fuente: 'manual' };
const limiteDe = (cliente) => (cliente?.limite_credito > 0 ? escribirMonto(cliente.limite_credito) : '');

export const validarCliente = (c) => {
  const e = {};
  const errDoc = errorDocumento(c.numero_documento, null);
  if (!c.numero_documento) e.numero_documento = 'Ingresa el DNI (8 dígitos) o RUC (11 dígitos).';
  else if (errDoc) e.numero_documento = errDoc;
  if (c.razon_social.trim().length < 2) e.razon_social = 'Ingresa el nombre o razón social.';
  if (c.correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.correo.trim())) e.correo = 'El correo no es válido.';
  if (c.telefono && !/^\+?\d{6,15}$/.test(c.telefono.replace(/[\s-]/g, ''))) e.telefono = 'Entre 6 y 15 dígitos.';
  return e;
};

/**
 * @param cliente   null = registrar; objeto = editar
 * @param inicial   valores iniciales al registrar (p. ej. el documento escrito en la venta)
 * @param puedeFiar muestra el límite de crédito (solo quien administra; el servidor también lo exige)
 * @param onGuardado (clienteGuardado, mensaje) => void
 */
const ClienteModal = ({ isOpen, cliente = null, inicial = null, puedeFiar = false, onClose, onGuardado }) => {
  const editando = Boolean(cliente);
  const [valores, setValores] = useState(VACIO);
  const [limite, setLimite] = useState('');
  const [errores, setErrores] = useState({});
  const [guardando, setGuardando] = useState(false);
  const [errorGeneral, setErrorGeneral] = useState('');
  const [consulta, setConsulta] = useState({ tipo: 'idle', mensaje: '' });
  const ultimo = useRef('');

  useEffect(() => {
    if (!isOpen) return;
    setValores(editando
      ? Object.fromEntries(Object.keys(VACIO).map((k) => [k, cliente[k] ?? VACIO[k]]))
      : { ...VACIO, ...(inicial ?? {}) });
    setLimite(limiteDe(cliente));
    setErrores({});
    setErrorGeneral('');
    setConsulta({ tipo: 'idle', mensaje: '' });
    ultimo.current = editando ? cliente.numero_documento : '';
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, cliente]);

  const cambiar = (campo, valor) => {
    setValores((p) => ({ ...p, [campo]: valor }));
    setErrores((p) => (p[campo] ? { ...p, [campo]: undefined } : p));
  };

  const consultar = async (doc) => {
    if (!doc || doc === ultimo.current || errorDocumento(doc, null)) return;
    ultimo.current = doc;
    setConsulta({ tipo: 'buscando', mensaje: 'Consultando…' });
    try {
      const r = await fetch(`/api/clientes/buscar?documento=${doc}`, { headers: { Accept: 'application/json' } });
      const data = await r.json().catch(() => ({}));
      if (r.ok && data.fuente === 'local' && !editando) {
        setErrores((p) => ({ ...p, numero_documento: 'Ya hay un cliente registrado con ese documento.' }));
        setConsulta({ tipo: 'idle', mensaje: '' });
      } else if (r.ok) {
        const c = data.cliente;
        setValores((p) => ({
          ...p,
          razon_social: c.razon_social ?? p.razon_social,
          direccion: c.direccion ?? p.direccion,
          fuente: data.fuente === 'consulta' ? 'consulta' : p.fuente,
        }));
        const aviso = c.estado && c.estado !== 'ACTIVO' ? `. Contribuyente ${c.estado}` : '';
        setConsulta({ tipo: aviso ? 'aviso' : 'ok', mensaje: `Datos de SUNAT/RENIEC${aviso}` });
      } else {
        setConsulta({ tipo: 'aviso', mensaje: data.message || 'No se encontró. Ingresa los datos manualmente.' });
      }
    } catch {
      setConsulta({ tipo: 'aviso', mensaje: 'No se pudo consultar. Ingresa los datos manualmente.' });
    }
  };

  // RUC válido: se consulta solo; DNI: tras una pausa (8 dígitos pueden ser el inicio de un RUC).
  useEffect(() => {
    if (!isOpen) return undefined;
    const doc = valores.numero_documento;
    if (doc.length === 11 && rucValido(doc)) {
      consultar(doc);
      return undefined;
    }
    if (doc.length === 8) {
      const t = setTimeout(() => consultar(doc), 700);
      return () => clearTimeout(t);
    }
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valores.numero_documento, isOpen]);

  const guardar = async (e) => {
    e?.preventDefault();
    // Este modal se abre dentro del formulario de venta: los eventos de React atraviesan el
    // portal, así que se cortan aquí para no enviar también la venta.
    e?.stopPropagation();
    if (guardando) return;
    const locales = validarCliente(valores);
    if (Object.keys(locales).length) {
      setErrores(locales);
      return;
    }
    setGuardando(true);
    setErrorGeneral('');
    try {
      const r = await fetch(editando ? `/api/clientes/${cliente.id}` : '/api/clientes', {
        method: editando ? 'PUT' : 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify(puedeFiar ? { ...valores, limite_credito: leerMonto(limite) } : valores),
      });
      const data = await r.json().catch(() => ({}));
      if (r.ok) onGuardado?.(data.data, data.message);
      else if (r.status === 422) setErrores(erroresDeServidor(data));
      else setErrorGeneral(data.message || `Error ${r.status} al guardar.`);
    } catch {
      setErrorGeneral('No se pudo conectar con el servidor.');
    } finally {
      setGuardando(false);
    }
  };

  const Icono = { buscando: LoaderCircle, ok: CheckCircle2, aviso: AlertCircle }[consulta.tipo];
  const color = { buscando: 'text-slate-600', ok: 'text-acento-700', aviso: 'text-amber-800' }[consulta.tipo];

  // Se abre dentro del diálogo de cliente del punto de venta: ninguna tecla debe llegar allá (Escape cerraría los dos).
  const teclas = (e) => {
    e.stopPropagation();
    if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.preventDefault();
    if (e.key === 'Escape' && !guardando) onClose();
  };

  return (
    <div className="contents" onKeyDown={teclas}>
      <Modal abierto={isOpen} onCerrar={onClose} bloqueado={guardando} titulo={editando ? 'Editar cliente' : 'Registrar cliente'} pie={(
        <>
          <Boton onClick={onClose} disabled={guardando}>Cancelar</Boton>
          <Boton type="submit" form="form-cliente" variante="primario" cargando={guardando}>{guardando ? 'Guardando' : editando ? 'Guardar cambios' : 'Registrar cliente'}</Boton>
        </>
      )}>
        <form id="form-cliente" onSubmit={guardar} noValidate className="grid gap-4 sm:grid-cols-2">
          {errorGeneral && <AvisoError className="sm:col-span-2">{errorGeneral}</AvisoError>}

          <div className="sm:col-span-2">
            <Campo etiqueta="DNI o RUC" error={errores.numero_documento}>
              <span className="relative mt-1.5 block sm:max-w-[calc(50%-0.5rem)]">
                <input autoFocus inputMode="numeric" aria-invalid={Boolean(errores.numero_documento)} className={clase(errores.numero_documento, 'mt-0 pr-12 tabular-nums')}
                  value={valores.numero_documento} maxLength={11} placeholder="8 u 11 dígitos"
                  onChange={(e) => { cambiar('numero_documento', limpiarDocumento(e.target.value)); setConsulta({ tipo: 'idle', mensaje: '' }); }} />
                <BotonIcono icono={Search} etiqueta="Buscar sus datos en SUNAT o RENIEC" className="absolute right-px top-px"
                  onClick={() => { ultimo.current = ''; consultar(valores.numero_documento); }} />
              </span>
            </Campo>
            {consulta.tipo !== 'idle' && !errores.numero_documento && (
              <p className={`mt-1.5 flex items-center gap-1.5 text-sm font-medium ${color}`} role="status">
                {Icono && <Icono className={`h-4 w-4 shrink-0 ${consulta.tipo === 'buscando' ? 'animate-spin' : ''}`} aria-hidden="true" />}
                {consulta.mensaje}
              </p>
            )}
          </div>

          <Campo etiqueta="Nombre o razón social" error={errores.razon_social} className="sm:col-span-2">
            <input aria-invalid={Boolean(errores.razon_social)} className={clase(errores.razon_social)} value={valores.razon_social} maxLength={150}
              onChange={(e) => cambiar('razon_social', e.target.value)} />
          </Campo>

          <Campo etiqueta="Dirección" opcional error={errores.direccion} className="sm:col-span-2">
            <input aria-invalid={Boolean(errores.direccion)} className={clase(errores.direccion)} value={valores.direccion} maxLength={150}
              onChange={(e) => cambiar('direccion', e.target.value)} />
          </Campo>

          <Campo etiqueta="Teléfono" opcional error={errores.telefono}>
            <input type="tel" inputMode="tel" aria-invalid={Boolean(errores.telefono)} className={clase(errores.telefono, 'tabular-nums')} value={valores.telefono} maxLength={16}
              placeholder="987654321" onChange={(e) => cambiar('telefono', e.target.value.replace(/[^\d+]/g, ''))} />
          </Campo>
          <Campo etiqueta="Correo" opcional error={errores.correo}>
            <input type="email" aria-invalid={Boolean(errores.correo)} className={clase(errores.correo)} value={valores.correo} maxLength={150} placeholder="cliente@correo.com"
              onChange={(e) => cambiar('correo', e.target.value)} />
          </Campo>

          {puedeFiar && (
            <div className="border-t border-slate-200 pt-4 sm:col-span-2">
              <Campo etiqueta="¿Hasta cuánto puede deber?" error={errores.limite_credito}
                ayuda={cliente?.deuda > 0
                  ? `Hoy debe ${formatoSoles(cliente.deuda)}. Pasado el límite, la cajera necesita el PIN de un administrador.`
                  : 'Vacío: sin crédito. Para fiarle, la cajera necesitará el PIN de un administrador.'}>
                <InputMonto valor={limite} error={errores.limite_credito} placeholder="Sin crédito"
                  onCambio={(v) => { setLimite(v); setErrores((p) => ({ ...p, limite_credito: undefined })); }} />
              </Campo>
            </div>
          )}
        </form>
      </Modal>
    </div>
  );
};

export default ClienteModal;
