// Armazón de las pantallas de acceso: formulario a un lado y la tienda de ejemplo al otro. En celular, solo el formulario.
import React from 'react';
import { Head, Link, usePage } from '@inertiajs/react';
import { Aviso, Entrada, Marca, foco } from '@/Components/kit';
import { cn } from '@/lib/utils';
import EscenaTienda from '@/Pages/Auth/components/EscenaTienda';

/** `estado`: aviso de éxito que manda el servidor. `accion`: enlace a la derecha del logo. `enEspera`: tienda aún vacía. */
export default function GuestLayout({ titulo, pestana, detalle, estado, accion, enEspera = false, ancho = 'max-w-[420px]', children }) {
  const { flash } = usePage().props;
  return (
    <div className="min-h-dvh bg-white lg:grid lg:grid-cols-2">
      <Head title={pestana ?? titulo} />
      <div className="flex min-h-dvh flex-col px-5 sm:px-10">
        <header className="flex min-h-[72px] items-center justify-between gap-4 py-4">
          <Link href="/" aria-label="POS.M, ir al inicio" className={cn('rounded-lg', foco)}><Marca /></Link>
          {accion}
        </header>
        <main className="flex flex-1 flex-col justify-start pb-12 pt-8 sm:justify-center sm:pt-4">
          <Entrada className={cn('mx-auto w-full', ancho)}>
            <h1 className="text-[30px] font-bold leading-tight tracking-[-0.025em] text-slate-950 sm:text-[34px]">{titulo}</h1>
            {detalle && <p className="mt-2 text-pretty text-base text-slate-600">{detalle}</p>}
            {flash?.error && <Aviso tono="error" className="mt-6">{flash.error}</Aviso>}
            {estado && <Aviso tono="bien" className="mt-6">{estado}</Aviso>}
            <div className="mt-7">{children}</div>
          </Entrada>
        </main>
      </div>
      <div className="hidden lg:sticky lg:top-0 lg:block lg:h-dvh"><EscenaTienda enEspera={enEspera} /></div>
    </div>
  );
}

/** Enlace de texto de las pantallas de acceso. */
export const claseEnlace = cn('rounded font-semibold text-marca-700 hover:text-marca-800 hover:underline', foco);
