// Lista del mantenimiento: tabla en la computadora y tarjetas en el celular, con el mismo esqueleto y vacío.
// La usan Compras, Proveedores, Clientes, Sucursales, Almacenes, Promociones y Cuentas por cobrar.
import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, SearchX } from 'lucide-react';
import { Boton, Esqueleto, Ilustracion, Tabla, Vacio, ilustracionDe } from '@/Components/kit';
import { cn } from '@/lib/utils';
import { urlFoto } from '@/Pages/ArticuloManage/components/FotoArticulo';

const CORTES = { md: ['hidden md:block', 'md:hidden'], lg: ['hidden lg:block', 'lg:hidden'], xl: ['hidden xl:block', 'xl:hidden'] };

/**
 * @param columnas columnas de <Tabla>
 * @param tarjeta  (fila) => contenido de la tarjeta en pantallas chicas
 * @param corte    ancho desde el que se ve la tabla: 'md' | 'lg' | 'xl'
 */
export const Lista = ({ columnas, datos, tarjeta, cargando = false, buscando = false, vacio, porPagina = 25, corte = 'lg', ...props }) => {
  const [visibles, setVisibles] = useState(porPagina);
  const [enTabla, enTarjetas] = CORTES[corte];
  useEffect(() => { setVisibles(porPagina); }, [datos, porPagina]);
  // La tabla copia `right` al HTML: como texto no ensucia la consola con avisos de React.
  const alineadas = useMemo(() => columnas.map((c) => (c.right ? { ...c, right: 'true' } : c)), [columnas]);
  const sinDatos = buscando
    ? <Vacio icono={SearchX} titulo="Sin coincidencias" detalle="Prueba con otra palabra o quita los filtros." />
    : vacio;

  return (
    <>
      <div className={enTabla}>
        <Tabla columnas={alineadas} datos={datos} cargando={cargando} buscando={buscando} vacio={vacio} porPagina={porPagina} {...props} />
      </div>
      <div className={cn('border-t border-slate-200', enTarjetas)}>
        {cargando ? (
          <div className="space-y-3 p-5" role="status" aria-label="Cargando">{[0, 1, 2, 3].map((i) => <Esqueleto key={i} className="h-16" />)}</div>
        ) : datos.length === 0 ? sinDatos : (
          <ul className="divide-y divide-slate-200/80">
            {datos.slice(0, visibles).map((fila) => <li key={fila.id} className="px-5 py-4 text-[15px]">{tarjeta(fila)}</li>)}
          </ul>
        )}
        {!cargando && datos.length > visibles && (
          <div className="border-t border-slate-200 p-4"><Boton icono={ChevronDown} className="w-full" onClick={() => setVisibles((n) => n + porPagina)}>Ver más ({datos.length - visibles})</Boton></div>
        )}
      </div>
    </>
  );
};

/** Dato principal y, debajo, el secundario. */
export const DosLineas = ({ titulo, detalle, className }) => (
  <div className={cn('min-w-0', className)}>
    <p className="break-words font-semibold text-slate-950">{titulo}</p>
    {detalle && <p className="break-words text-sm text-slate-600">{detalle}</p>}
  </div>
);

/** Dato que no se registró: un guion para la vista, el texto para el lector de pantalla. */
export const SinDato = ({ children }) => <span className="text-slate-500"><span aria-hidden="true">—</span><span className="sr-only">{children}</span></span>;

/** Foto del artículo o, si no tiene, su dibujo. */
export const FotoArticulo = ({ articulo, nombre, familia, className = 'h-10 w-10' }) => {
  const foto = urlFoto(articulo);
  return (
    <span className={cn('grid shrink-0 place-items-center overflow-hidden rounded-lg bg-slate-100', className)}>
      {foto ? <img src={foto} alt="" loading="lazy" className="h-full w-full object-cover" /> : <Ilustracion tipo={ilustracionDe(nombre, familia)} className="h-4/5 w-4/5" />}
    </span>
  );
};

/** '2026-06-16 00:00:00' → '16/06/2026' (sin pasar por Date: no se corre de día por la zona horaria). */
export const fechaCorta = (iso) => (iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '');

export const plural = (n, uno, varios) => `${Number(n).toLocaleString('es-PE')} ${n === 1 ? uno : varios}`;
