// Datos del cliente: al ingresar el DNI/RUC se recuperan sus datos guardados o, si es
// nuevo, se consultan en SUNAT/RENIEC (API DBPeru). Siempre se pueden corregir a mano.
import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Loader2, Search, AlertCircle, UserPlus } from 'lucide-react';
import { Boton, Campo, claseInput, foco } from '@/Components/kit';
import ClienteModal from '@/Pages/Clientes/components/ClienteModal';
import { FACTURA, errorDocumento, limpiarDocumento, rucValido } from '../utils/venta';

const ClienteSection = ({ codDocumento, cliente, onCambio, errores = {}, obligatorio = false }) => {
  const [estado, setEstado] = useState({ tipo: 'idle', mensaje: '' }); // idle | buscando | ok | aviso | error
  const [registrando, setRegistrando] = useState(false);
  const ultimoBuscado = useRef('');
  const esFactura = codDocumento === FACTURA;

  const buscar = async (doc) => {
    if (!doc || doc === ultimoBuscado.current) return;
    const error = errorDocumento(doc, codDocumento);
    if (error) {
      setEstado({ tipo: 'error', mensaje: error });
      return;
    }
    ultimoBuscado.current = doc;
    setEstado({ tipo: 'buscando', mensaje: 'Buscando…' });
    try {
      const r = await fetch(`/api/clientes/buscar?documento=${doc}`, { headers: { Accept: 'application/json' } });
      const data = await r.json().catch(() => ({}));
      if (r.ok) {
        const c = data.cliente;
        onCambio({
          cliente_nombre: c.razon_social ?? '',
          cliente_direccion: c.direccion ?? '',
          cliente_fuente: data.fuente,
        });
        const advertencia = c.estado && c.estado !== 'ACTIVO' ? ` · Contribuyente ${c.estado}` : '';
        setEstado({
          tipo: advertencia ? 'aviso' : 'ok',
          mensaje: (data.fuente === 'local' ? 'Cliente registrado' : 'Datos de SUNAT/RENIEC') + advertencia,
        });
      } else {
        onCambio({ cliente_fuente: 'manual' });
        setEstado({ tipo: 'aviso', mensaje: data.message || 'No se encontró. Ingresa los datos manualmente.' });
      }
    } catch {
      setEstado({ tipo: 'aviso', mensaje: 'No se pudo consultar. Ingresa los datos manualmente.' });
    }
  };

  // RUC completo y válido: se busca solo. Un DNI (8 dígitos) se busca tras una pausa,
  // porque 8 dígitos también pueden ser el comienzo de un RUC.
  useEffect(() => {
    const doc = cliente.cliente_documento;
    if (doc.length === 11 && rucValido(doc)) {
      buscar(doc);
      return undefined;
    }
    if (doc.length === 8) {
      const t = setTimeout(() => buscar(doc), 700);
      return () => clearTimeout(t);
    }
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cliente.cliente_documento]);

  const cambiarDocumento = (valor) => {
    const doc = limpiarDocumento(valor);
    if (doc !== cliente.cliente_documento) {
      // Cambió el documento: los datos traídos para el anterior ya no aplican.
      const venianDeBusqueda = ['local', 'consulta'].includes(cliente.cliente_fuente);
      onCambio({
        cliente_documento: doc,
        ...(venianDeBusqueda ? { cliente_nombre: '', cliente_direccion: '', cliente_fuente: 'manual' } : {}),
      });
      ultimoBuscado.current = '';
      setEstado({ tipo: 'idle', mensaje: '' });
    }
  };

  const Icono = { buscando: Loader2, ok: CheckCircle2, aviso: AlertCircle, error: AlertCircle }[estado.tipo];
  const color = { buscando: 'text-slate-600', ok: 'text-emerald-700', aviso: 'text-amber-800', error: 'text-red-700' }[estado.tipo];

  return (
    <fieldset className="space-y-3">
      <div className="mb-1 flex items-center justify-between">
        <legend className="text-base font-semibold text-slate-950">Datos del cliente</legend>
        <Boton variante="suave" tamano="sm" icono={UserPlus} className="text-marca-700 hover:text-marca-800" onClick={() => setRegistrando(true)}>Registrar cliente</Boton>
      </div>

      <Campo
        etiqueta={esFactura ? 'RUC' : 'DNI o RUC'}
        opcional={!esFactura && !obligatorio}
        error={errores.cliente_documento}
        ayuda={!esFactura && !obligatorio ? 'Si lo dejas vacío, la venta sale a Clientes varios.' : null}
      >
        <div className="relative mt-1.5">
          <input
            type="text"
            inputMode="numeric"
            className={claseInput(errores.cliente_documento, 'mt-0 pr-12 tabular-nums')}
            placeholder={esFactura ? '20XXXXXXXXX' : 'DNI u RUC'}
            value={cliente.cliente_documento}
            maxLength={11}
            onChange={(e) => cambiarDocumento(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                ultimoBuscado.current = '';
                buscar(cliente.cliente_documento);
              }
            }}
          />
          <button
            type="button"
            title="Buscar"
            aria-label="Buscar cliente"
            onClick={() => {
              ultimoBuscado.current = '';
              buscar(cliente.cliente_documento);
            }}
            className={`absolute right-1 top-1 flex h-[34px] w-10 items-center justify-center rounded-lg text-slate-600 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-950 ${foco}`}
          >
            <Search className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
        </div>
      </Campo>
      {estado.tipo !== 'idle' && !errores.cliente_documento && (
        <p className={`-mt-1 flex items-center gap-1.5 text-sm ${color}`} role="status">
          {Icono && <Icono className={`h-4 w-4 shrink-0 ${estado.tipo === 'buscando' ? 'animate-spin' : ''}`} />}
          {estado.mensaje}
        </p>
      )}

      <Campo etiqueta={esFactura ? 'Razón social' : 'Nombre o razón social'} opcional={!esFactura && cliente.cliente_documento === ''} error={errores.cliente_nombre}>
        <input
          type="text"
          className={claseInput(errores.cliente_nombre)}
          placeholder={esFactura ? 'Se completa con el RUC' : 'Clientes varios'}
          value={cliente.cliente_nombre}
          maxLength={150}
          onChange={(e) => onCambio({ cliente_nombre: e.target.value })}
        />
      </Campo>

      <Campo etiqueta="Dirección" opcional error={errores.cliente_direccion}>
        <input
          type="text"
          className={claseInput(errores.cliente_direccion)}
          value={cliente.cliente_direccion}
          maxLength={150}
          onChange={(e) => onCambio({ cliente_direccion: e.target.value })}
        />
      </Campo>
      <ClienteModal
        isOpen={registrando}
        inicial={cliente.cliente_documento ? { numero_documento: cliente.cliente_documento } : null}
        onClose={() => setRegistrando(false)}
        onGuardado={(c) => {
          setRegistrando(false);
          ultimoBuscado.current = c.numero_documento;
          onCambio({
            cliente_documento: c.numero_documento,
            cliente_nombre: c.razon_social ?? '',
            cliente_direccion: c.direccion ?? '',
            cliente_fuente: 'local',
          });
          setEstado({ tipo: 'ok', mensaje: 'Cliente registrado' });
        }}
      />
    </fieldset>
  );
};

export default ClienteSection;
