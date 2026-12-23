// Configuración de las cajas de la empresa (solo quien administra).
import React, { useCallback, useEffect, useState } from 'react';
import { CircleDollarSign, Lock, Pencil, Plus, ReceiptText, ShieldCheck, Store, Tag, Warehouse } from 'lucide-react';
import { AvisoError, Boton, Entrada, Esqueleto, Insignia, Pagina, Tarjeta, Vacio, claseTarjeta, toast } from '@/Components/kit';
import { cn } from '@/lib/utils';
import { pedir } from '@/Pages/Caja/utils/caja';
import { formatoSoles } from '@/Pages/Ventas/utils/venta';
import CajaForm, { CAMPO_SERIE } from './components/CajaForm';
import PinAdministrador from './components/PinAdministrador';
import UltimasAutorizaciones from './components/UltimasAutorizaciones';

/** Un dato con su ícono. "Automático" se dice en gris: lo eligió el sistema, no la persona. */
const Dato = ({ icono: Icono, nombre, valor, automatico, falta }) => (
  <div className="flex min-w-0 items-start gap-3">
    <Icono className="mt-0.5 h-5 w-5 shrink-0 text-slate-500" aria-hidden="true" />
    <div className="min-w-0">
      <dt className="text-sm text-slate-600">{nombre}</dt>
      <dd className="break-words font-semibold text-slate-950">
        {valor ?? <span className="font-normal text-slate-600">{falta}</span>}
        {automatico && valor && <span className="block text-sm font-normal text-slate-600">Automático</span>}
      </dd>
    </div>
  </div>
);

const TarjetaCaja = ({ caja, tipos, onEditar }) => {
  const reglas = [
    caja.cierre_ciego ? 'Cierre a ciegas' : 'Quien cierra ve la diferencia',
    caja.vender_sin_stock ? 'Vende sin stock' : 'Solo vende lo que hay en stock',
    caja.permite_cambiar_precio ? 'Puede cambiar precios' : 'Cambiar un precio pide PIN',
    caja.imprimir_ticket ? `Imprime cada venta en ${caja.ancho_ticket} mm` : `Imprime si lo piden, en ${caja.ancho_ticket} mm`,
  ];
  return (
    <li className={cn(claseTarjeta, 'min-w-0 overflow-hidden')}>
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <div className="flex min-w-0 items-center gap-3.5">
          <span className={cn('grid h-11 w-11 shrink-0 place-items-center rounded-xl', caja.estado ? 'bg-marca-50 text-marca-700' : 'bg-slate-100 text-slate-500')}><Store className="h-[22px] w-[22px]" aria-hidden="true" /></span>
          <div className="min-w-0">
            <h2 className={cn('break-words text-[17px] font-semibold', caja.estado ? 'text-slate-950' : 'text-slate-600')}>{caja.nombre}</h2>
            <p className="text-sm text-slate-600">{!caja.estado ? 'No se puede abrir' : caja.abierta_por ? `La tiene ${caja.abierta_por}` : 'Lista para abrir'}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Insignia tono={caja.estado && caja.abierta_por ? 'bien' : 'neutro'}>{!caja.estado ? 'Inactiva' : caja.abierta_por ? 'Abierta' : 'Libre'}</Insignia>
          <Boton tamano="sm" icono={Pencil} onClick={onEditar} aria-label={`Editar ${caja.nombre}`}>Editar</Boton>
        </div>
      </div>

      <dl className="grid gap-x-6 gap-y-4 border-t border-slate-100 px-5 py-4 sm:grid-cols-2">
        <Dato icono={Warehouse} nombre="Almacén" valor={caja.almacen} automatico={caja.almacen_id === null} falta="No hay ninguno" />
        <Dato icono={Tag} nombre="Lista de precios" valor={caja.lista_precios} automatico={caja.lista_precios_id === null} falta="Último precio de venta" />
        <Dato icono={CircleDollarSign} nombre="Fondo sugerido" valor={caja.fondo_sugerido === null ? null : formatoSoles(caja.fondo_sugerido)} falta="Sin fondo" />
        <Dato icono={ShieldCheck} nombre="Descuento sin PIN" valor={caja.descuento_maximo > 0 ? `Hasta ${caja.descuento_maximo} %` : 'Ninguno'} />
      </dl>

      <div className="border-t border-slate-100 px-5 py-4">
        <h3 className="flex items-center gap-2 text-sm font-medium text-slate-600"><ReceiptText className="h-[18px] w-[18px] text-slate-500" aria-hidden="true" /> Comprobantes que emite</h3>
        <ul className="mt-2.5 grid grid-cols-3 gap-2">
          {tipos.map((t) => {
            const serie = caja.series?.[t.codigo];
            const defecto = String(t.codigo) === String(caja.comprobante_defecto); // el 12 viaja como número
            return (
              <li key={t.codigo} className={cn('min-w-0 rounded-control border px-3 py-2.5', defecto ? 'border-marca-300 bg-marca-50' : 'border-slate-200')}>
                <p className="truncate text-sm text-slate-700">{t.nombre}</p>
                <p className={cn('font-precio text-2xl font-bold leading-tight', serie ? 'text-slate-950' : 'text-slate-500')}>{serie ?? '—'}</p>
                <p className="text-sm text-slate-600">{!serie ? 'No la emite' : defecto ? 'Por defecto' : caja[CAMPO_SERIE[t.codigo]] === null ? 'Automática' : 'Fija'}</p>
              </li>
            );
          })}
        </ul>
      </div>

      <ul className="flex flex-wrap gap-x-5 gap-y-1.5 border-t border-slate-100 bg-slate-50 px-5 py-3 text-sm text-slate-700">
        {reglas.map((r) => <li key={r} className="inline-flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-slate-400" aria-hidden="true" />{r}</li>)}
      </ul>
    </li>
  );
};

const CajasIndex = () => {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState(null);
  const [formulario, setFormulario] = useState({ abierto: false, caja: null });

  const cargar = useCallback(async () => {
    const r = await pedir('/api/cajas');
    setError(r.ok ? null : { prohibido: r.status === 403, mensaje: r.mensaje });
    if (r.ok) setDatos(r.data);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const cerrarFormulario = () => setFormulario((f) => ({ ...f, abierto: false }));

  if (error?.prohibido) {
    return (
      <Pagina titulo="Cajas">
        <Tarjeta>
          <Vacio icono={Lock} titulo="Solo quien administra configura las cajas" detalle="Si necesitas cambiar algo de tu caja, pídeselo al administrador de la empresa.">
            <Boton href="/caja" variante="primario">Ir a mi caja</Boton>
          </Vacio>
        </Tarjeta>
      </Pagina>
    );
  }

  return (
    <Pagina titulo="Cajas" descripcion="Con qué almacén, precios y series trabaja cada punto de cobro."
      volver={{ href: '/caja', nombre: 'Caja' }}
      acciones={<Boton variante="primario" icono={Plus} disabled={!datos} onClick={() => setFormulario({ abierto: true, caja: null })}>Nueva caja</Boton>}>
      <AvisoError onReintentar={cargar}>{error?.mensaje}</AvisoError>

      {!datos ? !error && (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]" role="status" aria-label="Cargando cajas"><Esqueleto className="h-96 rounded-tarjeta" /><Esqueleto className="h-96 rounded-tarjeta" /></div>
      ) : (
        <Entrada className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
          {datos.cajas.length === 0
            ? <Tarjeta><Vacio icono={Store} titulo="Aún no hay cajas" detalle="Crea la primera para empezar a vender." /></Tarjeta>
            : <ul className={cn('grid gap-5', datos.cajas.length > 1 && '2xl:grid-cols-2')}>{datos.cajas.map((c) => <TarjetaCaja key={c.id} caja={c} tipos={datos.tipos} onEditar={() => setFormulario({ abierto: true, caja: c })} />)}</ul>}
          <div className="grid min-w-0 gap-5 lg:grid-cols-2 xl:grid-cols-1">
            <PinAdministrador />
            <UltimasAutorizaciones cuantas={datos.cajas.length > 1 ? 4 : 2} />
          </div>
        </Entrada>
      )}

      {datos && (
        <CajaForm
          isOpen={formulario.abierto}
          caja={formulario.caja}
          datos={datos}
          onClose={() => { cerrarFormulario(); cargar(); }}
          onSerieCreada={(cod, serie) => setDatos((d) => ({ ...d, series: { ...d.series, [cod]: [...(d.series?.[cod] ?? []), serie].sort() } }))}
          onGuardada={(mensaje) => { cerrarFormulario(); toast(mensaje || 'Guardado'); cargar(); }}
        />
      )}
    </Pagina>
  );
};

export default CajasIndex;
