// Crear o editar una caja. Un dato vacío es "Automático" y se dice qué significa hoy.
import React, { useEffect, useRef, useState } from 'react';
import { Link } from '@inertiajs/react';
import { Plus } from 'lucide-react';
import Modal from '@/Components/ui/Modal';
import { cn } from '@/lib/utils';
import { Campo, PieFormulario } from '@/Pages/ArticuloManage/components/ArticuloForm';
import { AvisoError, Boton, FORMULARIO, InputMonto, TextoError, claseInput } from '@/Pages/Caja/components/comunes';
import { escribirMonto, leerMonto, pedir } from '@/Pages/Caja/utils/caja';
import { limpiarPrecio } from '@/Pages/Ventas/utils/venta';

export const CAMPO_SERIE = { '03': 'serie_boleta', '01': 'serie_factura', 12: 'serie_ticket' };

const NUEVA = {
  nombre: '', almacen_id: null, lista_precios_id: null, serie_boleta: null, serie_factura: null, serie_ticket: null,
  comprobante_defecto: '03', fondo_sugerido: '', cierre_ciego: false, vender_sin_stock: false, estado: true,
  descuento_maximo: '0', permite_cambiar_precio: false, ancho_ticket: 80, imprimir_ticket: false,
};
const MONTOS = ['fondo_sugerido', 'descuento_maximo'];

const valoresDe = (caja) => (caja
  ? Object.fromEntries(Object.keys(NUEVA).map((k) => [k, MONTOS.includes(k) ? (caja[k] === null ? '' : escribirMonto(caja[k])) : caja[k]]))
  : NUEVA);

const Interruptor = ({ activo, onCambio, titulo, disabled, error, children }) => (
  <div className="py-4">
    <button type="button" role="switch" aria-checked={activo} disabled={disabled} onClick={() => onCambio(!activo)}
      className="group flex min-h-[44px] w-full items-start justify-between gap-4 rounded-lg text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-marca-600 focus-visible:ring-offset-4 disabled:cursor-not-allowed disabled:opacity-60">
      <span className="min-w-0">
        <span className="block text-base font-semibold text-slate-950">{titulo}</span>
        <span className="mt-0.5 block text-[15px] leading-relaxed text-slate-600">{children}</span>
      </span>
      <span className={cn('relative mt-0.5 h-7 w-12 shrink-0 rounded-full transition-colors duration-200', activo ? 'bg-marca-600' : 'bg-slate-400')} aria-hidden="true">
        <span className={cn('absolute left-1 top-1 h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200 ease-out motion-reduce:transition-none', activo && 'translate-x-5')} />
      </span>
    </button>
    <TextoError>{error}</TextoError>
  </div>
);

/** Select con "Automático (hoy: X)". Conserva a la vista un valor guardado que ya no está disponible. */
const SelectAutomatico = ({ valor, opciones, hoy, onCambio, error, ...props }) => (
  <select className={claseInput(error, 'pr-9')} value={valor ?? ''} onChange={(e) => onCambio(e.target.value || null)} aria-invalid={Boolean(error)} {...props}>
    <option value="">{hoy ? `Automático (hoy: ${hoy})` : 'Automático'}</option>
    {valor !== null && valor !== undefined && !opciones.some((o) => String(o.valor) === String(valor)) && (
      <option value={valor}>El elegido ya no está disponible</option>
    )}
    {opciones.map((o) => <option key={o.valor} value={o.valor}>{o.texto}</option>)}
  </select>
);

const CampoSerie = ({ tipo, series, automatica, valor, error, onCambio, onCreada }) => {
  const [creando, setCreando] = useState(false);
  const [nueva, setNueva] = useState('');
  const [errorNueva, setErrorNueva] = useState('');
  const [guardando, setGuardando] = useState(false);
  const faltan = series.length === 0;

  const crear = async () => {
    if (guardando) return;
    if (!nueva.trim()) {
      setErrorNueva(`Escribe la serie, por ejemplo ${tipo.ejemplo}.`);
      return;
    }
    setGuardando(true);
    const r = await pedir('/api/ventas/series', { metodo: 'POST', cuerpo: { cod_documento: String(tipo.codigo), serie: nueva.trim() } });
    setGuardando(false);
    if (!r.ok) {
      setErrorNueva(r.errores.serie || r.mensaje);
      return;
    }
    onCreada(tipo.codigo, r.data.data.serie);
    setCreando(false);
    setNueva('');
    setErrorNueva('');
  };

  return (
    <div>
      {faltan ? (
        <>
          <p className="text-[15px] font-medium text-slate-700">{tipo.nombre}</p>
          <p className="mt-1 text-[15px] text-slate-600">No hay ninguna serie de {tipo.nombre.toLowerCase()}. Sin una serie no se puede emitir este comprobante.</p>
          {valor && <p className="mt-1 text-[15px] text-slate-600">La serie {valor} ya no está activa. <button type="button" className="min-h-[44px] font-semibold text-marca-700 underline" onClick={() => onCambio(null)}>Quitarla</button></p>}
          <TextoError>{error}</TextoError>
        </>
      ) : (
        <Campo label={tipo.nombre} error={error}>
          <SelectAutomatico valor={valor} hoy={automatica ?? series[0]} opciones={series.map((s) => ({ valor: s, texto: s }))} onCambio={onCambio} error={error} />
        </Campo>
      )}
      {creando ? (
        <div className="mt-2">
          <div className="flex gap-2">
            <input type="text" autoFocus maxLength={4} value={nueva} placeholder={tipo.ejemplo} autoComplete="off" spellCheck={false}
              aria-label={`Nueva serie de ${tipo.nombre.toLowerCase()}`} aria-invalid={Boolean(errorNueva)}
              className={claseInput(errorNueva, 'mt-0 min-w-0 flex-1 uppercase')}
              onChange={(e) => { setNueva(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '')); setErrorNueva(''); }}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); crear(); } }} />
            <Boton onClick={crear} disabled={guardando}>{guardando ? 'Creando…' : 'Crear'}</Boton>
          </div>
          <TextoError>{errorNueva}</TextoError>
        </div>
      ) : (
        <button type="button" onClick={() => setCreando(true)}
          className="mt-1 inline-flex min-h-[44px] items-center gap-1.5 rounded text-[15px] font-semibold text-marca-700 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-marca-600">
          <Plus className="h-4 w-4" aria-hidden="true" /> {faltan ? `Crear serie de ${tipo.nombre.toLowerCase()}` : 'Crear otra serie'}
        </button>
      )}
    </div>
  );
};

const CajaForm = ({ isOpen, caja, datos, onClose, onGuardada, onSerieCreada }) => {
  const [valores, setValores] = useState(NUEVA);
  const [errores, setErrores] = useState({});
  const [guardando, setGuardando] = useState(false);
  const enviando = useRef(false);

  useEffect(() => {
    if (!isOpen) return;
    setValores(valoresDe(caja));
    setErrores({});
  }, [isOpen, caja]);

  const poner = (campo) => (v) => {
    setValores((p) => ({ ...p, [campo]: v }));
    setErrores((p) => ({ ...p, [campo]: undefined, general: undefined }));
  };
  const abierta = Boolean(caja?.abierta_por);
  const seriesDe = (cod) => datos.series?.[cod] ?? [];

  const guardar = async (e) => {
    e?.preventDefault();
    if (enviando.current) return;
    if (!valores.nombre.trim()) {
      setErrores({ nombre: 'Ponle un nombre a la caja.' });
      return;
    }
    const tope = leerMonto(valores.descuento_maximo) ?? 0;
    if (tope > 100) {
      setErrores({ descuento_maximo: 'El descuento va de 0 a 100 %.' });
      return;
    }
    enviando.current = true;
    setGuardando(true);
    const id = (v) => (v === null ? null : Number(v));
    const r = await pedir(caja ? `/api/cajas/${caja.id}` : '/api/cajas', {
      metodo: caja ? 'PUT' : 'POST',
      cuerpo: { ...valores, nombre: valores.nombre.trim(), almacen_id: id(valores.almacen_id), lista_precios_id: id(valores.lista_precios_id), fondo_sugerido: leerMonto(valores.fondo_sugerido), descuento_maximo: tope },
    });
    enviando.current = false;
    setGuardando(false);
    if (r.ok) {
      onGuardada(r.data.message);
      return;
    }
    const conocidos = Object.fromEntries(Object.entries(r.errores).filter(([k]) => k in NUEVA));
    setErrores({ ...conocidos, general: r.errores.general || (Object.keys(conocidos).length ? 'Revisa los datos marcados.' : r.mensaje) });
  };

  return (
    <Modal isOpen={isOpen} onClose={guardando ? () => {} : onClose} title={caja ? `Editar ${caja.nombre}` : 'Nueva caja'}>
      <form onSubmit={guardar} noValidate className={cn('space-y-6 p-1', FORMULARIO)}>
        {abierta && (
          <p className="rounded-lg bg-slate-100 px-4 py-3 text-[15px] text-slate-800">
            {caja.abierta_por} la está usando. Hasta que cierre su turno no puedes cambiar el almacén, la lista de precios, el cierre a ciegas ni desactivarla.
          </p>
        )}

        <Campo label="Nombre" requerido error={errores.nombre}>
          <input type="text" maxLength={60} value={valores.nombre} placeholder="Ej. Caja 2" aria-invalid={Boolean(errores.nombre)}
            className={claseInput(errores.nombre)} onChange={(e) => poner('nombre')(e.target.value)} />
        </Campo>

        <div className="grid gap-4 sm:grid-cols-2">
          <Campo label="Almacén" error={errores.almacen_id} ayuda="De aquí sale el stock de lo que se vende.">
            <SelectAutomatico valor={valores.almacen_id} hoy={datos.almacenes[0]?.nombre} disabled={abierta} error={errores.almacen_id} onCambio={poner('almacen_id')}
              opciones={datos.almacenes.map((a) => ({ valor: a.id, texto: a.sucursal ? `${a.nombre} (${a.sucursal})` : a.nombre }))} />
          </Campo>
          <Campo label="Lista de precios" error={errores.lista_precios_id}
            ayuda={datos.listas_precios.length ? 'Si un artículo no está en la lista, se usa su último precio de venta.' : 'No hay listas activas: se usa el último precio de venta.'}>
            <SelectAutomatico valor={valores.lista_precios_id} hoy={datos.listas_precios[0]?.nombre} disabled={abierta} error={errores.lista_precios_id} onCambio={poner('lista_precios_id')}
              opciones={datos.listas_precios.map((l) => ({ valor: l.id, texto: l.nombre }))} />
          </Campo>
          {datos.almacenes.length === 0 && (
            <p className="text-[15px] text-red-700 sm:col-span-2">
              No hay ningún almacén activo y sin almacén no se puede vender. <Link href="/almacenes" className="font-semibold underline">Crear un almacén</Link>
            </p>
          )}
        </div>

        <section className="border-t border-slate-200 pt-5">
          <h3 className="text-base font-semibold text-slate-950">Comprobantes</h3>
          <p className="mt-0.5 text-[15px] text-slate-600">La serie con la que esta caja emite cada comprobante.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {datos.tipos.map((t) => (
              <CampoSerie key={`${caja?.id ?? 'nueva'}-${t.codigo}`} tipo={t} series={seriesDe(t.codigo)} automatica={datos.series_automaticas?.[t.codigo]} valor={valores[CAMPO_SERIE[t.codigo]]}
                error={errores[CAMPO_SERIE[t.codigo]]} onCambio={poner(CAMPO_SERIE[t.codigo])}
                onCreada={(cod, serie) => { onSerieCreada(cod, serie); poner(CAMPO_SERIE[cod])(serie); }} />
            ))}
            <Campo label="Comprobante por defecto" error={errores.comprobante_defecto} ayuda="El que aparece elegido al cobrar.">
              <select className={claseInput(errores.comprobante_defecto, 'pr-9')} value={valores.comprobante_defecto} onChange={(e) => poner('comprobante_defecto')(e.target.value)}>
                {datos.tipos.map((t) => <option key={t.codigo} value={t.codigo}>{t.nombre}{seriesDe(t.codigo).length ? '' : ' (falta su serie)'}</option>)}
              </select>
            </Campo>
          </div>
        </section>

        <section className="border-t border-slate-200 pt-5">
          <h3 className="mb-3 text-base font-semibold text-slate-950">Efectivo e inventario</h3>
          <Campo label="Fondo sugerido" error={errores.fondo_sugerido} ayuda="Se ofrece al abrir el turno; quien abre puede poner otro monto. Opcional.">
            <InputMonto valor={valores.fondo_sugerido} error={errores.fondo_sugerido} placeholder="Sin fondo" onCambio={poner('fondo_sugerido')} />
          </Campo>
          <div className="mt-2 divide-y divide-slate-200">
            <Interruptor titulo="Cierre a ciegas" activo={valores.cierre_ciego} disabled={abierta} error={errores.cierre_ciego} onCambio={poner('cierre_ciego')}>
              Quien cierra cuenta el efectivo sin ver cuánto debería haber, y no se entera si falta o sobra. Solo quien administra ve la diferencia.
            </Interruptor>
            <Interruptor titulo="Vender sin stock (permitir stock negativo)" activo={valores.vender_sin_stock} error={errores.vender_sin_stock} onCambio={poner('vender_sin_stock')}>
              Para negocios que no controlan stock. La cajera vende todo sin avisos; el inventario sigue restando y puede quedar en negativo hasta que registres la compra.
            </Interruptor>
          </div>
        </section>

        <section className="border-t border-slate-200 pt-5">
          <h3 className="text-base font-semibold text-slate-950">Descuentos y precios</h3>
          <p className="mt-0.5 text-[15px] text-slate-600">Lo que la cajera puede hacer sola. Si se pasa, el punto de venta pide el PIN de un administrador.</p>
          <div className="mt-4">
            <Campo label="Descuento máximo sin PIN" error={errores.descuento_maximo}
              ayuda={leerMonto(valores.descuento_maximo) > 0 ? `En un producto de S/ 10.00 puede rebajar hasta S/ ${Math.min(10, leerMonto(valores.descuento_maximo) / 10).toFixed(2)}. Las promociones no cuentan.` : 'Con 0, todo descuento pide el PIN. Las promociones no cuentan.'}>
              <span className="relative mt-1 block">
                <input type="text" inputMode="decimal" autoComplete="off" value={valores.descuento_maximo} placeholder="0" aria-invalid={Boolean(errores.descuento_maximo)}
                  className={claseInput(errores.descuento_maximo, 'mt-0 pl-4 pr-11 text-right tabular-nums')} onChange={(e) => poner('descuento_maximo')(limpiarPrecio(e.target.value))} />
                <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-base text-slate-500" aria-hidden="true">%</span>
              </span>
            </Campo>
          </div>
          <Interruptor titulo="Puede cambiar precios" activo={valores.permite_cambiar_precio} error={errores.permite_cambiar_precio} onCambio={poner('permite_cambiar_precio')}>
            La cajera escribe otro precio al vender. Apagado, cambiarlo pide el PIN. Si un artículo no tiene precio, siempre puede escribirlo.
          </Interruptor>
        </section>

        <section className="border-t border-slate-200 pt-5">
          <h3 className="text-base font-semibold text-slate-950">Ticket</h3>
          <div className="mt-3">
            <Campo label="Ancho del papel" error={errores.ancho_ticket} ayuda="El de la impresora de esta caja. El de 80 mm es el más común.">
              <select className={claseInput(errores.ancho_ticket, 'pr-9')} value={valores.ancho_ticket} onChange={(e) => poner('ancho_ticket')(Number(e.target.value))}>
                <option value={80}>80 mm</option>
                <option value={58}>58 mm</option>
              </select>
            </Campo>
          </div>
          <Interruptor titulo="Imprimir al terminar cada venta" activo={valores.imprimir_ticket} error={errores.imprimir_ticket} onCambio={poner('imprimir_ticket')}>
            El ticket sale solo. Apagado, la cajera lo imprime cuando el cliente lo pide.
          </Interruptor>
        </section>

        <section className="border-t border-slate-200 pt-1">
          <Interruptor titulo="Caja activa" activo={valores.estado} disabled={abierta} error={errores.estado} onCambio={poner('estado')}>
            Una caja inactiva no se puede abrir, pero conserva su historial.
          </Interruptor>
        </section>

        <AvisoError>{errores.general}</AvisoError>
        <div className="pie">
          <PieFormulario onCancelar={onClose} onGuardar={guardar} guardando={guardando} textoGuardar={caja ? 'Guardar cambios' : 'Crear caja'} />
        </div>
      </form>
    </Modal>
  );
};

export default CajaForm;
