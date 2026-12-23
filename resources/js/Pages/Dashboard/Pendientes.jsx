// Últimas ventas y lo que se está acabando.
import React from 'react';
import { PackageCheck, ReceiptText } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Insignia, Tarjeta, Vacio } from '@/Components/kit';
import { formatoFecha, formatoHora } from '@/Pages/Ventas/utils/fecha';
import { comprobante, claveVenta } from '@/Pages/Ventas/utils/ventas';
import { hoy, numero, soles } from '@/Pages/Reportes/utils/reportes';
import { EnlaceTarjeta } from './Hoy';
import { FotoArticulo } from './Piezas';

export const UltimasVentas = ({ ventas }) => (
  <Tarjeta titulo="Últimas ventas" sinRelleno acciones={ventas.length > 0 && <EnlaceTarjeta href="/ventas">Ver todas</EnlaceTarjeta>}>
    {ventas.length === 0 ? <Vacio icono={ReceiptText} titulo="Aún no hay ventas" detalle="Aquí verás cada venta apenas se cobre." className="py-10" /> : (
      <ul className="divide-y divide-slate-100 border-t border-slate-100">
        {ventas.map((v) => {
          const hora = formatoHora(v.HORAEMISION);
          return (
            <li key={claveVenta(v)} className="flex items-center gap-4 px-5 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-slate-950">{v.RAZONSOCIALCLI || 'Clientes varios'}</p>
                <p className="text-sm tabular-nums text-slate-600">{comprobante(v)}</p>
              </div>
              {v.anulada && <Insignia tono="mal">Anulada</Insignia>}
              <div className="text-right">
                <p className={cn('whitespace-nowrap font-semibold tabular-nums', v.anulada ? 'text-slate-600 line-through' : 'text-slate-950')}>{soles(v.TOTAL_VENTA)}</p>
                <p className="whitespace-nowrap text-sm tabular-nums text-slate-600">{v.FEMI_VENTA.slice(0, 10) === hoy() && hora ? hora : formatoFecha(v.FEMI_VENTA)}</p>
              </div>
            </li>
          );
        })}
      </ul>
    )}
  </Tarjeta>
);

const cuanto = (a) => (a.stock <= 0 ? 'Agotado' : `Quedan ${numero(a.stock, 2)}`);

export const PorAgotarse = ({ datos: { total, agotados, articulos } }) => (
  <Tarjeta titulo="Por agotarse" sinRelleno acciones={total > 0 && <EnlaceTarjeta href="/inventario">Ver inventario</EnlaceTarjeta>}
    detalle={total > 0 && `${numero(total)} ${total === 1 ? 'artículo' : 'artículos'}${agotados ? `, ${numero(agotados)} sin stock` : ''}`}>
    {total === 0 ? <Vacio icono={PackageCheck} titulo="Todo tiene stock" detalle="Aquí verás los artículos que lleguen a su stock mínimo." className="py-10" /> : (
      <ul className="divide-y divide-slate-100 border-t border-slate-100">
        {articulos.map((a) => (
          <li key={a.cod} className="flex items-center gap-3.5 px-5 py-2.5">
            <FotoArticulo {...a} className="h-11 w-11" dibujo="h-8 w-8" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium text-slate-950" title={a.nombre}>{a.nombre}</p>
              <p className="text-sm text-slate-600">{a.minimo > 0 ? `Mínimo ${numero(a.minimo, 2)}` : 'Sin stock mínimo'}</p>
            </div>
            <Insignia tono={a.stock <= 0 ? 'mal' : 'alerta'}>{cuanto(a)}</Insignia>
          </li>
        ))}
      </ul>
    )}
  </Tarjeta>
);
