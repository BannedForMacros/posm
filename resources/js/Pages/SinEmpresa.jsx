// Cuenta sin empresa activa: o todavía nadie la agregó, o tiene varias y debe elegir con cuál trabajar.
import React, { useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import { ArrowRight, Check, Copy, LogOut, RefreshCw, ShieldCheck, Store } from 'lucide-react';
import GuestLayout, { claseEnlace } from '@/Layouts/GuestLayout';
import { Boton, foco, toast } from '@/Components/kit';
import { cn } from '@/lib/utils';

const Paso = ({ numero, titulo, children }) => (
  <li className="relative flex gap-4 pb-7 last:pb-0 [&:not(:last-child)]:before:absolute [&:not(:last-child)]:before:bottom-1 [&:not(:last-child)]:before:left-[17px] [&:not(:last-child)]:before:top-11 [&:not(:last-child)]:before:w-0.5 [&:not(:last-child)]:before:bg-slate-200">
    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-marca-50 font-bold tabular-nums text-marca-800" aria-hidden="true">{numero}</span>
    <div className="min-w-0 flex-1 pt-1.5"><h2 className="text-base font-semibold leading-6 text-slate-950">{titulo}</h2><div className="mt-1 text-slate-600">{children}</div></div>
  </li>
);

const ElegirEmpresa = ({ empresas }) => {
  const [entrando, setEntrando] = useState(null);
  const entrar = (e) => { setEntrando(e.id); router.post(`/empresa-activa/${e.id}`, { destino: 'dashboard' }, { onFinish: () => setEntrando(null) }); };
  return (
    <ul className="space-y-2.5">
      {empresas.map((e) => (
        <li key={e.id}>
          <button type="button" onClick={() => entrar(e)} disabled={entrando !== null} aria-busy={entrando === e.id}
            className={cn('group flex min-h-[72px] w-full items-center gap-4 rounded-tarjeta border border-slate-300 bg-white px-4 py-3 text-left transition-[border-color,background-color] duration-150 hover:border-marca-500 hover:bg-marca-50 disabled:cursor-wait disabled:opacity-60', foco)}>
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-control bg-marca-50 text-marca-700 group-hover:bg-white"><Store className="h-5 w-5" aria-hidden="true" /></span>
            <span className="min-w-0 flex-1"><span className="block truncate text-base font-semibold text-slate-950">{e.nombre}</span><span className="block text-sm tabular-nums text-slate-600">RUC {e.ruc}{e.rol === 'admin' && ', eres administrador'}</span></span>
            <ArrowRight className="h-5 w-5 shrink-0 text-slate-500 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-marca-700" aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  );
};

const Pendiente = ({ correo }) => {
  const [copiado, setCopiado] = useState(false);
  const [revisando, setRevisando] = useState(false);
  const copiar = async () => {
    try { await navigator.clipboard.writeText(correo); setCopiado(true); setTimeout(() => setCopiado(false), 2000); } catch { toast('No se pudo copiar. Selecciona el correo y cópialo a mano.', 'error'); }
  };
  const revisar = () => router.reload({
    onStart: () => setRevisando(true), onFinish: () => setRevisando(false),
    onSuccess: ({ props }) => (props.auth?.empresas?.length ? router.visit('/dashboard') : toast('Todavía no te agregan. Vuelve a revisar en un momento.', 'info')),
  });
  return (
    <>
      <ol>
        <Paso numero={1} titulo="Avisa a quien administra POS.M">Es la persona que te creó el usuario o que lleva el sistema en tu tienda.</Paso>
        <Paso numero={2} titulo="Dale el correo de tu cuenta">
          <div className="mt-2 flex items-center gap-2 rounded-control border border-slate-300 bg-slate-50 py-1 pl-3.5 pr-1">
            <span className="min-w-0 flex-1 select-all break-all py-1.5 font-medium text-slate-950">{correo}</span>
            <button type="button" onClick={copiar} className={cn('inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-marca-700 hover:bg-marca-50', foco)}>
              {copiado ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}<span aria-live="polite">{copiado ? 'Copiado' : 'Copiar'}</span>
            </button>
          </div>
        </Paso>
        <Paso numero={3} titulo="Entra apenas te agreguen">No tienes que crear otra cuenta ni cambiar tu contraseña.</Paso>
      </ol>
      <Boton variante="primario" tamano="lg" icono={RefreshCw} cargando={revisando} onClick={revisar} className="mt-8 w-full">Ya me agregaron, entrar</Boton>
      <p className="mt-6 border-t border-slate-200 pt-6 text-slate-600">¿Antes sí podías entrar? Es posible que hayan desactivado la empresa o tu acceso. Lo resuelve la misma persona.</p>
    </>
  );
};

export default function SinEmpresa() {
  const { auth, empresaActual } = usePage().props;
  const user = auth?.user;
  const empresas = auth?.empresas ?? [];
  const nombre = user?.name?.split(' ')[0];
  const elegir = empresas.length > 0;
  return (
    <GuestLayout enEspera={!elegir} ancho="max-w-[460px]" pestana={elegir ? 'Elige tu empresa' : 'Cuenta sin empresa'}
      titulo={elegir ? '¿Con qué empresa vas a trabajar?' : `${nombre ? `${nombre}, tu` : 'Tu'} cuenta está lista. Falta tu tienda`}
      detalle={elegir ? 'Puedes cambiar de empresa cuando quieras desde la barra superior.' : 'Todavía no perteneces a ninguna empresa, por eso no hay ventas ni productos que mostrarte.'}
      accion={<Boton variante="suave" icono={LogOut} onClick={() => router.post('/logout')}>Cerrar sesión</Boton>}>
      {elegir ? <ElegirEmpresa empresas={empresas} /> : !user?.is_superadmin && <Pendiente correo={user?.email} />}
      {user?.is_superadmin && <Boton href="/admin" tamano="lg" icono={ShieldCheck} className="mt-6 w-full">Ir a la administración global</Boton>}
      {elegir && empresaActual && <p className="mt-6 text-slate-600">Ahora estás en {empresaActual.nombre}. <Link href="/dashboard" className={claseEnlace}>Seguir ahí</Link></p>}
    </GuestLayout>
  );
}
