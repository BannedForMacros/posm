// Estructura común: menú lateral, barra superior y contenido a todo el ancho.
import React, { useEffect, useState } from 'react';
import { usePage } from '@inertiajs/react';
import FlashMessages from '@/Components/admin/FlashMessages';
import { cn } from '@/lib/utils';

const leer = (clave) => { try { return JSON.parse(localStorage.getItem(clave) ?? 'false'); } catch { return false; } };

/** `menu` y `barra` son funciones: reciben el estado del menú (plegado, abierto) y cómo cambiarlo. */
const Armazon = ({ clave, menu, barra, children }) => {
  const ruta = usePage().url.split('?')[0];
  const [plegado, setPlegado] = useState(() => leer(clave));
  const [abierto, setAbierto] = useState(false);
  useEffect(() => { localStorage.setItem(clave, JSON.stringify(plegado)); }, [clave, plegado]);
  useEffect(() => { setAbierto(false); }, [ruta]);
  return (
    <div className="min-h-screen bg-lienzo">
      <FlashMessages />
      {menu({ plegado, abierto, onPlegar: () => setPlegado((v) => !v), onCerrar: () => setAbierto(false) })}
      <div className={cn('flex min-h-screen flex-col transition-[padding] duration-300 ease-salida', plegado ? 'lg:pl-[76px]' : 'lg:pl-64')}>
        {barra({ onMenu: () => setAbierto(true) })}
        <main className="mx-auto w-full max-w-[1680px] flex-1 px-4 py-5 sm:px-6 sm:py-6">{children}</main>
      </div>
    </div>
  );
};
export default Armazon;
