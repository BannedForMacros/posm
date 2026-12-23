// Portada pública. La idea: no describe el punto de venta, lo pone a funcionar.
import React from 'react';
import { Head, Link, usePage } from '@inertiajs/react';
import { motion, useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/utils';
import Marca, { DataBusiness } from '@/Components/kit/Marca';
import CajaDemo from './Landing/CajaDemo';
import Cuadre from './Landing/Cuadre';
import Mostrador from './Landing/Mostrador';
import Panel from './Landing/Panel';
import Teclado from './Landing/Teclado';

const focoClaro = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-marca-600';
const boton = 'inline-flex min-h-[52px] items-center justify-center whitespace-nowrap rounded-xl px-5 text-base font-bold sm:px-6 transition-[background-color,border-color,transform] duration-150 active:scale-[0.98]';
const botonPrincipal = cn(boton, 'bg-acento-500 text-tinta-950 hover:bg-acento-400', focoClaro);
const botonBorde = cn(boton, 'border border-white/50 text-white hover:border-white hover:bg-white/10', focoClaro);
const VENTAS = 'mailto:ventas@dbperu.com?subject=Quiero%20conocer%20POS.M';

export default function Welcome() {
  const quieto = useReducedMotion();
  const { auth } = usePage().props;
  const entrar = auth?.user ? { href: '/dashboard', texto: 'Ir a mi negocio' } : { href: '/login', texto: 'Iniciar sesión' };
  const sube = (retraso) => ({ initial: quieto ? false : { opacity: 0, y: 22 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1], delay: retraso } });

  return (
    <div className="min-h-screen bg-white text-base">
      <Head title="Punto de venta para tu negocio">
        <meta name="description" content="Punto de venta para tiendas, minimarkets, ferreterías, farmacias y librerías. Vende con un toque, controla la caja y conoce tu stock." />
      </Head>

      <div className="relative bg-marca-600 text-white">
        <header className="mx-auto flex max-w-[1240px] items-center justify-between px-5 py-4 sm:px-8">
          <Marca claro icono="h-10 w-10" className="[&>span]:text-xl [&_svg>rect]:fill-tinta-950" />
          <Link href={entrar.href} className={cn('inline-flex min-h-[44px] items-center rounded-control px-4 text-base font-semibold text-white transition-colors duration-150 hover:bg-marca-700', focoClaro)}>{entrar.texto}</Link>
        </header>

        <div className="mx-auto max-w-[1240px] px-5 pt-10 sm:px-8 lg:pt-12">
          <div className="grid items-end gap-x-12 gap-y-7 lg:grid-cols-[1fr_400px]">
            <motion.h1 {...sube(0)} className="text-[clamp(36px,10.4vw,56px)] font-normal leading-[1.02] !tracking-[-0.045em] sm:text-6xl lg:text-[76px]">Cobra rápido.<br /><strong className="whitespace-nowrap font-bold">Cuadra siempre<span aria-hidden="true" className="text-acento-500">_</span></strong></motion.h1>
            <motion.div {...sube(0.08)} className="lg:pb-2">
              <p className="max-w-md text-lg leading-relaxed text-white">El punto de venta para tu tienda, minimarket, ferretería, farmacia o librería. Toca el producto, cobra y sigue con el que viene.</p>
              <div className="mt-6 flex flex-wrap items-center gap-3"><Link href={auth?.user ? '/dashboard' : '/register'} className={botonPrincipal}>{auth?.user ? 'Ir a mi negocio' : 'Crear mi cuenta'}</Link><a href={VENTAS} className={botonBorde}>Hablar con ventas</a></div>
            </motion.div>
          </div>
        </div>

        {/* La caja monta sobre la sección siguiente. */}
        <div className="relative mt-12 pb-20 lg:mt-14">
          <motion.div {...sube(0.16)} className="relative z-10 mx-auto max-w-[1240px] px-5 sm:px-8"><CajaDemo /></motion.div>
        </div>
      </div>

      <Cuadre />
      <Mostrador />
      <Panel />
      <Teclado />

      <section className="bg-marca-600 text-white">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-end justify-between gap-x-12 gap-y-8 px-5 py-20 sm:px-8 lg:py-28">
          <h2 className="max-w-3xl text-[40px] font-normal leading-[1.02] !tracking-[-0.045em] sm:text-6xl">Abre tu caja <strong className="font-bold">hoy<span aria-hidden="true" className="text-acento-500">_</span></strong></h2>
          <div className="flex flex-wrap gap-3"><Link href={auth?.user ? '/dashboard' : '/register'} className={botonPrincipal}>{auth?.user ? 'Ir a mi negocio' : 'Crear mi cuenta'}</Link><a href={VENTAS} className={botonBorde}>Hablar con ventas</a></div>
        </div>
      </section>
      <footer className="bg-tinta-950 text-slate-300">
        <div className="mx-auto grid max-w-[1240px] gap-x-16 gap-y-10 px-5 py-14 sm:px-8 md:grid-cols-[1fr_auto_auto]">
          <div>
            <a href="https://www.dbperu.com/" className={cn('inline-block rounded-lg', focoClaro)}><DataBusiness claro className="h-12" /></a>
            <p className="mt-4 max-w-sm">POS.M es un producto de Data Business, soluciones de captura de datos y punto de venta en Perú desde 1993.</p>
          </div>
          <address className="space-y-1.5 not-italic"><p className="font-semibold text-white">Contacto</p><p><a className="hover:text-white hover:underline" href="mailto:ventas@dbperu.com">ventas@dbperu.com</a></p><p><a className="hover:text-white hover:underline" href="tel:+5114420004">(511) 442-0004</a></p><p>Av. Juan de Arona 625, San Isidro, Lima</p></address>
          <div className="space-y-1.5"><p className="font-semibold text-white">Tu cuenta</p><p><Link href={entrar.href} className="hover:text-white hover:underline">{entrar.texto}</Link></p>{!auth?.user && <p><Link href="/register" className="hover:text-white hover:underline">Crear mi cuenta</Link></p>}</div>
        </div>
      </footer>
    </div>
  );
}
