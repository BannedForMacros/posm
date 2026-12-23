// Sección de un reporte: tarjeta con título y botón para bajarla a Excel.
import React from 'react';
import { Download } from 'lucide-react';
import { Tarjeta, claseBoton } from '@/Components/kit';
import { cn } from '@/lib/utils';

export const Exportar = ({ href, texto = 'Exportar', tamano = 'sm' }) => (
  <a href={href} className={claseBoton('borde', 'shrink-0', tamano)} title="Descarga un archivo que abre en Excel">
    <Download className="h-[18px] w-[18px]" aria-hidden="true" /> {texto}
  </a>
);

/** `lista` = el contenido es una tabla y va de borde a borde. */
const Panel = ({ titulo, detalle, accion, lista = false, className, children }) => (
  <Tarjeta titulo={titulo} detalle={detalle && <span className="block max-w-[75ch]">{detalle}</span>} acciones={accion} sinRelleno={lista} className={cn(lista && 'overflow-hidden', className)}>{children}</Tarjeta>
);

export default Panel;
