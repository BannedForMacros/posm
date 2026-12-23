import React from 'react';
import { Head, Link } from '@inertiajs/react';
import { ArrowRight, Barcode, Boxes, Store, Wallet } from 'lucide-react';

const FUNCIONES = [
    { icono: Barcode, titulo: 'Ventas al instante', texto: 'Productos a la vista, lector de código de barras y cobro en segundos.' },
    { icono: Wallet, titulo: 'Control de caja', texto: 'Apertura con monto inicial, ingresos, retiros y cierre con conteo.' },
    { icono: Boxes, titulo: 'Inventario y compras', texto: 'El stock se mueve con cada venta y con cada compra.' },
    { icono: Store, titulo: 'Varias empresas y locales', texto: 'Cada negocio con sus productos, precios, cajas y usuarios.' },
];

export default function Welcome() {
    return (
        <div className="min-h-screen bg-white text-slate-950">
            <Head title="Punto de venta" />

            <section className="bg-slate-950 text-white">
                <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
                    <span className="text-lg font-bold tracking-tight">POS.M</span>
                    <Link href="/login" className="rounded-lg px-4 py-2.5 text-[15px] font-medium text-slate-200 transition-colors hover:bg-white/10 hover:text-white">
                        Iniciar sesión
                    </Link>
                </header>
                <div className="mx-auto max-w-6xl px-6 pb-24 pt-20">
                    <h1 className="max-w-3xl text-balance text-4xl font-bold leading-tight tracking-tight sm:text-6xl">
                        El punto de venta para cualquier negocio
                    </h1>
                    <p className="mt-6 max-w-xl text-lg text-slate-300">
                        Vende, controla tu caja y conoce tu stock desde un solo lugar. Para tiendas, minimarkets, ferreterías, farmacias y más.
                    </p>
                    <Link href="/register" className="mt-10 inline-flex items-center gap-2 rounded-lg bg-marca-600 px-7 py-3.5 font-semibold text-white transition-colors hover:bg-marca-500">
                        Comenzar ahora <ArrowRight className="h-5 w-5" />
                    </Link>
                </div>
            </section>

            <section className="mx-auto grid max-w-6xl gap-x-12 gap-y-12 px-6 py-20 sm:grid-cols-2">
                {FUNCIONES.map(({ icono: Icono, titulo, texto }) => (
                    <div key={titulo} className="flex gap-5">
                        <Icono className="h-8 w-8 shrink-0 text-marca-600" strokeWidth={1.75} aria-hidden="true" />
                        <div>
                            <h2 className="text-xl font-semibold">{titulo}</h2>
                            <p className="mt-1.5 text-base text-slate-600">{texto}</p>
                        </div>
                    </div>
                ))}
            </section>
        </div>
    );
}
