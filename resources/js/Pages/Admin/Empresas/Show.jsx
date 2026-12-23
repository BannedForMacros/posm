// Ficha de una empresa: quiénes entran, dónde opera y sus datos, todo a la vista.
import React, { useState } from 'react';
import { router } from '@inertiajs/react';
import { LogIn, MapPin, Pencil, Plus, Power, UserMinus, UserPlus, Users } from 'lucide-react';
import { Aviso, Boton, BotonIcono, Cifras, Insignia, Tarjeta, Vacio, confirmar } from '@/Components/kit';
import { Estado, Identidad, PaginaAdmin, ROLES, plural } from '../components/comunes';
import LocalFormModal from '../Locales/components/LocalFormModal';
import AsignarUsuarioModal from './components/AsignarUsuarioModal';
import EmpresaFormModal from './components/EmpresaFormModal';

const quieto = { preserveScroll: true };
const Dato = ({ nombre, children }) => <div className="py-3 first:pt-0 last:pb-0"><dt className="text-sm text-slate-600">{nombre}</dt><dd className="mt-0.5 break-words font-medium text-slate-950">{children || <span className="font-normal text-slate-500">Sin registrar</span>}</dd></div>;

export default function EmpresaShow({ empresa, usuarios, usuariosDisponibles, locales, stats }) {
  const [ventana, setVentana] = useState(null); // 'empresa' | 'asignar' | 'local'
  const [local, setLocal] = useState(null);
  const cerrar = () => setVentana(null);
  const abrirLocal = (l = null) => { setLocal(l); setVentana('local'); };

  const cambiarEstado = async () => {
    if (empresa.estado && !(await confirmar({ titulo: `¿Desactivar ${empresa.nombre}?`, texto: 'Sus usuarios dejarán de poder entrar. No se borra nada y puedes activarla de nuevo.', confirmar: 'Desactivar' }))) return;
    router.patch(`/admin/empresas/${empresa.id}/estado`, {}, quieto);
  };
  const retirar = async (u) => {
    if (await confirmar({ titulo: `¿Retirar a ${u.name}?`, texto: `Ya no podrá entrar a ${empresa.nombre}. Su usuario y sus otras empresas se mantienen.`, confirmar: 'Retirar' })) router.delete(`/admin/empresas/${empresa.id}/usuarios/${u.id}`, quieto);
  };

  return (
    <PaginaAdmin titulo={empresa.nombre} volver={{ href: '/admin/empresas', nombre: 'Empresas' }}
      descripcion={<span className="tabular-nums">RUC {empresa.ruc}{empresa.razon_social !== empresa.nombre && ` · ${empresa.razon_social}`}</span>}
      acciones={(
        <>
          <Boton icono={Power} onClick={cambiarEstado}>{empresa.estado ? 'Desactivar' : 'Activar'}</Boton>
          <Boton icono={Pencil} onClick={() => setVentana('empresa')}>Editar</Boton>
          <Boton variante="primario" icono={LogIn} disabled={!empresa.estado} onClick={() => router.post(`/empresa-activa/${empresa.id}`, { destino: 'dashboard' })}>Entrar a la empresa</Boton>
        </>
      )}>
      {!empresa.estado && <Aviso tono="alerta">Esta empresa está inactiva: sus usuarios no pueden entrar a ella.</Aviso>}
      <Cifras cifras={[{ nombre: 'Artículos', valor: stats.articulos }, { nombre: 'Ventas', valor: stats.ventas }, { nombre: 'Compras', valor: stats.compras }, { nombre: 'Proveedores', valor: stats.proveedores }].map((c) => ({ ...c, valor: Number(c.valor).toLocaleString('es-PE') }))} />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-5">
          <Tarjeta titulo="Usuarios" detalle={usuarios.length ? `${plural(usuarios.length, 'persona entra', 'personas entran')} a esta empresa` : undefined} sinRelleno className="overflow-hidden"
            acciones={usuarios.length > 0 && <Boton icono={UserPlus} onClick={() => setVentana('asignar')}>Agregar usuario</Boton>}>
            {usuarios.length === 0
              ? <Vacio icono={Users} className="border-t border-slate-200 py-10" titulo="Nadie puede entrar todavía" detalle="Agrega al menos a quien la va a administrar."><Boton variante="primario" icono={UserPlus} onClick={() => setVentana('asignar')}>Agregar usuario</Boton></Vacio>
              : (
                <ul className="divide-y divide-slate-200 border-t border-slate-200">
                  {usuarios.map((u) => (
                    <li key={u.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2 pl-5 pr-3 sm:flex-nowrap">
                      <div className="min-w-0 flex-1 basis-[calc(100%-3.5rem)] sm:basis-auto"><Identidad persona nombre={u.name} detalle={u.email} /></div>
                      <div className="order-last flex w-full flex-wrap items-center gap-2 pb-1 pl-[52px] sm:order-none sm:w-auto sm:p-0">
                        {!u.activo && <Estado activo={false} no="Usuario inactivo" />}
                        {!u.membresia_activa && <Insignia tono="alerta">Acceso inactivo</Insignia>}
                        <Insignia punto={false} tono={u.rol === 'admin' ? 'marca' : 'neutro'}>{ROLES[u.rol] ?? 'Sin rol'}</Insignia>
                      </div>
                      <BotonIcono icono={UserMinus} etiqueta={`Retirar a ${u.name}`} tono="peligro" onClick={() => retirar(u)} />
                    </li>
                  ))}
                </ul>
              )}
          </Tarjeta>

          <Tarjeta titulo="Locales" detalle={locales.length ? plural(locales.length, 'local registrado', 'locales registrados') : undefined} sinRelleno className="overflow-hidden"
            acciones={locales.length > 0 && <Boton icono={Plus} onClick={() => abrirLocal()}>Nuevo local</Boton>}>
            {locales.length === 0
              ? <Vacio icono={MapPin} className="border-t border-slate-200 py-10" titulo="Sin locales" detalle="Un local agrupa sus almacenes, cajas y ventas."><Boton variante="primario" icono={Plus} onClick={() => abrirLocal()}>Nuevo local</Boton></Vacio>
              : (
                <ul className="divide-y divide-slate-200 border-t border-slate-200">
                  {locales.map((l) => (
                    <li key={l.id} className="flex items-center gap-3 py-3 pl-5 pr-3">
                      <div className="min-w-0 flex-1"><p className="truncate font-semibold text-slate-950">{l.nombre}</p><p className="truncate text-sm text-slate-600">{l.direccion || 'Sin dirección'}</p></div>
                      <Estado activo={l.estado} />
                      <div className="flex shrink-0">
                        <BotonIcono icono={Pencil} etiqueta={`Editar ${l.nombre}`} onClick={() => abrirLocal(l)} />
                        <BotonIcono icono={Power} etiqueta={`${l.estado ? 'Desactivar' : 'Activar'} ${l.nombre}`} onClick={() => router.patch(`/admin/locales/${l.id}/estado`, {}, quieto)} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
          </Tarjeta>
        </div>

        <Tarjeta titulo="Datos de la empresa" acciones={<Estado activo={empresa.estado} si="Activa" no="Inactiva" />}>
          <dl className="divide-y divide-slate-200">
            <Dato nombre="Razón social">{empresa.razon_social}</Dato>
            <Dato nombre="Nombre comercial">{empresa.nombre_comercial}</Dato>
            <Dato nombre="Teléfono">{empresa.telefono}</Dato>
            <Dato nombre="Correo">{empresa.email}</Dato>
            <Dato nombre="Dirección">{empresa.direccion}</Dato>
            <Dato nombre="Usa POS.M desde">{empresa.created_at}</Dato>
          </dl>
        </Tarjeta>
      </div>

      <EmpresaFormModal open={ventana === 'empresa'} onClose={cerrar} empresa={empresa} />
      <LocalFormModal open={ventana === 'local'} onClose={cerrar} local={local} empresaFija={empresa} />
      <AsignarUsuarioModal abierto={ventana === 'asignar'} onCerrar={cerrar} empresa={empresa} disponibles={usuariosDisponibles} />
    </PaginaAdmin>
  );
}
