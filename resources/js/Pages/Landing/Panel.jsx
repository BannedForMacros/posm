// Captura real del Inicio del sistema, con datos de demostración.
import React from 'react';

const HECHOS = [
  ['Quién vendió, a qué hora y qué', 'Reportes por cajero, producto, familia, forma de pago y hora del día.'],
  ['Todas tus sucursales', 'Varias empresas y locales, cada uno con sus productos, precios y cajas.'],
  ['Cada permiso con nombre', 'Descuentos, anulaciones y devoluciones guardan quién las hizo y quién las autorizó.'],
];

const Panel = () => (
  <section className="overflow-hidden bg-white">
    <div className="mx-auto max-w-[1240px] px-5 pt-20 sm:px-8 lg:pt-28">
      <h2 className="max-w-3xl text-[30px] font-normal leading-[1.12] !tracking-[-0.04em] text-slate-950 sm:text-[44px]">Tu negocio a la vista, <strong className="font-bold">aunque no estés en la tienda.</strong></h2>
      <dl className="mt-8 grid gap-x-10 gap-y-6 md:grid-cols-3">
        {HECHOS.map(([t, d]) => <div key={t}><dt className="text-lg font-semibold text-slate-950">{t}</dt><dd className="mt-1 text-slate-600">{d}</dd></div>)}
      </dl>
    </div>
    <div className="mt-12 bg-gradient-to-b from-white from-30% to-marca-100 to-30% pb-20 lg:pb-28">
      <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
      <img src="/img/portada/inicio.webp" width="1440" height="900" loading="lazy" alt="Inicio del sistema: ventas de hoy, gráfica del mes, productos más vendidos y cajas abiertas" className="w-full rounded-2xl border border-slate-200 shadow-flotante" />
      <p className="mt-3 text-sm text-slate-700">Pantalla del sistema con datos de demostración.</p>
      </div>
    </div>
  </section>
);
export default Panel;
