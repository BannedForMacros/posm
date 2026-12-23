// Administración global (superadmin): mismas piezas que la aplicación, otro menú.
import React from 'react';
import { Head, usePage } from '@inertiajs/react';
import { Building2, LayoutDashboard, MapPin, ShieldCheck, Store, Users } from 'lucide-react';
import BarraSuperior, { SelectorEmpresa } from '@/Components/BarraSuperior';
import MenuLateral, { EnlaceMenu } from '@/Components/MenuLateral';
import { esActiva } from '@/Components/navegacion';
import { Boton, Insignia } from '@/Components/kit/base';
import Armazon from './Armazon';

const ENLACES = [
  { nombre: 'Resumen', href: '/admin', icono: LayoutDashboard, exacta: true },
  { nombre: 'Empresas', href: '/admin/empresas', icono: Building2 },
  { nombre: 'Usuarios', href: '/admin/usuarios', icono: Users },
  { nombre: 'Locales', href: '/admin/locales', icono: MapPin },
];

export default function AdminLayout({ title = 'Administración', children }) {
  const { url, props: { empresaActual } } = usePage();
  const ruta = url.split('?')[0];
  return (
    <>
      <Head title={title} />
      <Armazon clave="adminSidebarCollapsed"
        menu={({ plegado, abierto, onPlegar, onCerrar }) => (
          <MenuLateral inicio="/admin" plegado={plegado} onPlegar={onPlegar} abierto={abierto} onCerrar={onCerrar}>
            <div className="space-y-0.5 pt-1">{ENLACES.map((e) => <EnlaceMenu key={e.href} {...e} activo={e.exacta ? ruta === e.href : esActiva(ruta, e.href)} plegado={plegado} onNavegar={onCerrar} />)}</div>
          </MenuLateral>
        )}
        barra={({ onMenu }) => (
          <BarraSuperior onMenu={onMenu}
            izquierda={empresaActual ? <SelectorEmpresa /> : <Insignia tono="marca" icono={ShieldCheck} className="py-2">Administración global</Insignia>}
            derecha={empresaActual && <Boton href="/dashboard" icono={Store}><span className="hidden sm:inline">Ir a la empresa</span><span className="sm:hidden">Ir</span></Boton>} />
        )}>
        {children}
      </Armazon>
    </>
  );
}
