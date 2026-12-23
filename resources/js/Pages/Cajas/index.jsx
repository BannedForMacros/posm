// Configuración de las cajas de la empresa (solo quien administra).
import React, { useCallback, useEffect, useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, Lock, Pencil, Plus, ShieldCheck } from 'lucide-react';
import MainLayout from '@/Layouts/MainLayout';
import { toast } from '@/Pages/ArticuloManage/hooks/useArticulos';
import { AvisoError, Boton, Entrada, claseBoton } from '@/Pages/Caja/components/comunes';
import { pedir } from '@/Pages/Caja/utils/caja';
import { formatoSoles } from '@/Pages/Ventas/utils/venta';
import CajaForm, { CAMPO_SERIE } from './components/CajaForm';
import PinAdministrador from './components/PinAdministrador';

const Dato = ({ nombre, valor, automatico, falta }) => (
  <div className="min-w-0">
    <dt className="text-slate-600">{nombre}</dt>
    <dd className="break-words font-medium text-slate-950">
      {valor ?? <span className="font-normal text-slate-600">{falta}</span>}
      {automatico && valor && <span className="font-normal text-slate-600"> (automático)</span>}
    </dd>
  </div>
);

const Fila = ({ caja, tipos, onEditar }) => {
  const defecto = tipos.find((t) => String(t.codigo) === String(caja.comprobante_defecto)); // el 12 viaja como número;
  const reglas = [
    caja.cierre_ciego && 'Cierre a ciegas', caja.vender_sin_stock && 'Vende sin stock',
    caja.permite_cambiar_precio && 'Puede cambiar precios', caja.imprimir_ticket && 'Imprime cada venta',
  ].filter(Boolean);
  return (
    <li className="p-4 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className={`break-words text-lg font-semibold ${caja.estado ? 'text-slate-950' : 'text-slate-600'}`}>{caja.nombre}</h2>
          <p className="text-[15px] text-slate-600">
            {!caja.estado ? 'Inactiva' : caja.abierta_por ? <span className="font-medium text-green-700">Abierta por {caja.abierta_por}</span> : 'Libre'}
            {reglas.length > 0 && `. ${reglas.join('. ')}`}
          </p>
        </div>
        <Boton icono={Pencil} onClick={onEditar} aria-label={`Editar ${caja.nombre}`}>Editar</Boton>
      </div>
      <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-3 text-[15px] sm:grid-cols-2 lg:grid-cols-4">
        <Dato nombre="Almacén" valor={caja.almacen} automatico={caja.almacen_id === null} falta="No hay ninguno" />
        <Dato nombre="Lista de precios" valor={caja.lista_precios} automatico={caja.lista_precios_id === null} falta="Último precio de venta" />
        {tipos.map((t) => (
          <Dato key={t.codigo} nombre={`Serie de ${t.nombre.toLowerCase()}`} valor={caja.series?.[t.codigo]} automatico={caja[CAMPO_SERIE[t.codigo]] === null} falta="No la emite" />
        ))}
        <Dato nombre="Por defecto" valor={defecto?.nombre} />
        <Dato nombre="Fondo sugerido" valor={caja.fondo_sugerido === null ? null : formatoSoles(caja.fondo_sugerido)} falta="Sin fondo" />
        <Dato nombre="Descuento sin PIN" valor={caja.descuento_maximo > 0 ? `Hasta ${caja.descuento_maximo} %` : 'Ninguno'} />
      </dl>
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
      <MainLayout>
        <Head title="Cajas" />
        <section className="mx-auto mt-6 max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:mt-16 sm:p-8">
          <Lock className="h-7 w-7 text-slate-500" aria-hidden="true" />
          <h1 className="mt-3 text-2xl font-bold text-slate-950">Solo quien administra configura las cajas</h1>
          <p className="mt-1 text-base text-slate-600">Si necesitas cambiar algo de tu caja, pídeselo al administrador de la empresa.</p>
          <Link href="/caja" className={claseBoton('primario', 'mt-6')}>Ir a mi caja</Link>
        </section>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <Head title="Cajas" />
      <div className="w-full space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-950">Cajas</h1>
            <p className="mt-0.5 max-w-[70ch] text-base text-slate-600">Define con qué almacén, precios y series trabaja cada punto de cobro.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/cajas/autorizaciones" className={claseBoton('borde')}><ShieldCheck className="h-[18px] w-[18px]" aria-hidden="true" /> Autorizaciones</Link>
            <Link href="/caja" className={claseBoton('borde')}><ArrowLeft className="h-[18px] w-[18px]" aria-hidden="true" /> Ir a Caja</Link>
            <Boton variante="primario" icono={Plus} disabled={!datos} onClick={() => setFormulario({ abierto: true, caja: null })}>Nueva caja</Boton>
          </div>
        </div>

        <AvisoError onReintentar={cargar}>{error?.mensaje}</AvisoError>

        {!datos ? !error && (
          <div className="space-y-4 rounded-xl bg-white p-6 shadow-sm motion-safe:animate-pulse" role="status" aria-label="Cargando cajas">
            <div className="h-7 w-48 rounded bg-slate-100" />
            <div className="h-24 rounded-lg bg-slate-100" />
            <div className="h-24 rounded-lg bg-slate-100" />
          </div>
        ) : (
          <Entrada>
            <ul className="divide-y divide-slate-200 rounded-xl bg-white shadow-sm">
              {datos.cajas.map((c) => <Fila key={c.id} caja={c} tipos={datos.tipos} onEditar={() => setFormulario({ abierto: true, caja: c })} />)}
              {datos.cajas.length === 0 && <li className="p-8 text-center text-base text-slate-600">Aún no hay cajas. Crea la primera para empezar a vender.</li>}
            </ul>
          </Entrada>
        )}

        {datos && <PinAdministrador />}
      </div>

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
    </MainLayout>
  );
};

export default CajasIndex;
