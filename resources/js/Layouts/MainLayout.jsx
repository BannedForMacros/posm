import React from 'react';
import Sidebar from '@/Components/sidebar';
import BarraSuperior from '@/Components/BarraSuperior';
import Armazon from './Armazon';

export default function MainLayout({ children }) {
  return (
    <Armazon clave="sidebarCollapsed"
      menu={({ plegado, abierto, onPlegar, onCerrar }) => <Sidebar collapsed={plegado} onToggleCollapse={onPlegar} mobileOpen={abierto} onCloseMobile={onCerrar} />}
      barra={({ onMenu }) => <BarraSuperior onMenu={onMenu} />}>
      {children}
    </Armazon>
  );
}
