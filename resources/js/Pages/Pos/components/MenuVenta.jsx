// Lo que se usa de vez en cuando en una venta, para no llenar el carrito de botones.
import React from 'react';
import { Menu, MenuButton, MenuItem, MenuItems } from '@headlessui/react';
import { Ellipsis } from 'lucide-react';
import { cn } from '@/lib/utils';
import { foco } from './Dialogo';

/** @param opciones [{ texto, Icono, alTocar, peligro }] */
const MenuVenta = ({ opciones, className }) => (
  <Menu>
    <MenuButton aria-label="Más opciones de la venta" className={cn(className, foco)}>
      <Ellipsis className="h-5 w-5" />
    </MenuButton>
    <MenuItems
      anchor={{ to: 'top end', gap: 6, padding: 8 }}
      transition
      className="z-[850] min-w-60 rounded-xl border border-slate-200 bg-white p-1 shadow-xl transition duration-150 ease-out focus:outline-none data-[closed]:translate-y-1 data-[closed]:opacity-0 motion-reduce:transition-none"
    >
      {opciones.map(({ texto, Icono, alTocar, peligro }) => (
        <MenuItem key={texto}>
          <button type="button" onClick={alTocar}
            className={cn('flex h-12 w-full items-center gap-3 rounded-lg px-3 text-left text-base font-medium data-[focus]:bg-slate-100', peligro ? 'text-red-700' : 'text-slate-900')}>
            <Icono className="h-5 w-5 shrink-0" /> {texto}
          </button>
        </MenuItem>
      ))}
    </MenuItems>
  </Menu>
);

export default MenuVenta;
