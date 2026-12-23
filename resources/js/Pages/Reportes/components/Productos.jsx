// Ventas por producto y por familia. Se pide al abrir la pestaña: es la consulta más pesada.
import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { AvisoError, claseInput } from '@/Pages/Caja/components/comunes';
import { normalizar, numero, parte, soles } from '../utils/reportes';
import Panel, { Esqueleto, Exportar } from './Panel';
import Tabla, { Proporcion } from './Tabla';

const Productos = ({ datos, error, onReintentar, exportar }) => {
  const [busqueda, setBusqueda] = useState('');
  const [familia, setFamilia] = useState('');

  const filas = useMemo(() => {
    const palabras = normalizar(busqueda).split(/\s+/).filter(Boolean);
    return (datos?.productos ?? []).filter((p) => {
      if (familia && (p.familia ?? 'Sin familia') !== familia) return false;
      const texto = normalizar(`${p.codigo} ${p.producto ?? 'producto sin ficha'}`);
      return palabras.every((w) => texto.includes(w));
    });
  }, [datos, busqueda, familia]);

  if (error) return <AvisoError onReintentar={onReintentar}>{error}</AvisoError>;
  if (!datos) return <div role="status" aria-label="Cargando productos"><Esqueleto alto="h-96" /></div>;

  const suma = (campo, lista = filas) => lista.reduce((s, p) => s + p[campo], 0);
  const total = suma('neto', datos.productos);
  const hayDevoluciones = datos.productos.some((p) => p.devuelto);

  return (
    <div className="grid items-start gap-4 sm:gap-6 min-[1500px]:grid-cols-[5fr_3fr]">
      <Panel titulo="Ventas por producto" accion={<Exportar href={exportar('productos')} />}
        detalle={datos.sin_detalle ? `Esta tabla suma ${soles(Math.abs(datos.sin_detalle))} ${datos.sin_detalle > 0 ? 'menos' : 'más'} que las ventas netas: hay ventas antiguas cuyo detalle de productos falta o no coincide con el total.` : null}>
        {datos.productos.length > 0 && (
          <div className="mb-2 flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-500" aria-hidden="true" />
              <input type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} aria-label="Buscar producto" placeholder="Nombre o código" className={claseInput(false, 'mt-0 pl-10')} />
            </div>
            <select value={familia} onChange={(e) => setFamilia(e.target.value)} aria-label="Familia" className={claseInput(false, 'mt-0 pr-9 sm:w-56')}>
              <option value="">Todas las familias</option>
              {datos.familias.map((f) => <option key={f.familia} value={f.familia}>{f.familia}</option>)}
            </select>
          </div>
        )}
        <Tabla nombre="Ventas por producto" filas={filas} claveFila={(f) => f.cod}
          vacio={datos.productos.length ? 'Ningún producto coincide con tu búsqueda.' : 'No se vendieron productos en este periodo.'} columnas={[
            { clave: 'producto', titulo: 'Producto', ancho: '40%', celda: (f) => <>{f.producto ?? 'Producto sin ficha'} <span className="block text-[15px] font-normal text-slate-600">{f.codigo}</span></> },
            { clave: 'cantidad', titulo: 'Cantidad', tipo: 'numero' },
            ...(hayDevoluciones ? [{ clave: 'devuelto', titulo: 'Devoluciones', tipo: 'soles', total: soles(suma('devuelto')) }] : []),
            { clave: 'neto', titulo: 'Ventas netas', tipo: 'soles', total: soles(suma('neto')), principal: true },
            { clave: 'parte', titulo: 'Parte del total', orden: false, ancha: true, ancho: '20%', celda: (f) => <Proporcion valor={parte(f.neto, total)} /> },
          ]} />
      </Panel>
      <Panel titulo="Por familia" accion={<Exportar href={exportar('familias')} />}>
        <Tabla nombre="Ventas por familia" filas={datos.familias} claveFila={(f) => f.familia} vacio="No se vendieron productos en este periodo." columnas={[
          { clave: 'familia', titulo: 'Familia' },
          { clave: 'productos', titulo: 'Productos', tipo: 'numero', total: numero(datos.productos.length) },
          { clave: 'neto', titulo: 'Ventas netas', tipo: 'soles', total: soles(total), principal: true },
        ]} />
      </Panel>
    </div>
  );
};

export default Productos;
