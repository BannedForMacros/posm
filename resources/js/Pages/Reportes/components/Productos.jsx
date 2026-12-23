// Ventas por producto y por familia. Se pide al abrir la pestaña: es la consulta más pesada.
import React, { useMemo, useState } from 'react';
import { AvisoError, Buscador, Esqueleto, Selector } from '@/Components/kit';
import { FotoArticulo } from '@/Pages/Dashboard/Piezas';
import { normalizar, numero, parte, soles } from '../utils/reportes';
import Panel, { Exportar } from './Panel';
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
  if (!datos) return <div role="status" aria-label="Cargando productos"><Esqueleto className="h-96 rounded-tarjeta" /></div>;

  const suma = (campo, lista = filas) => lista.reduce((s, p) => s + p[campo], 0);
  const total = suma('neto', datos.productos);
  const mayor = Math.max(...datos.productos.map((p) => p.neto), 0);

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
      <Panel titulo="Ventas por producto" lista accion={<Exportar href={exportar('productos')} />}
        detalle={datos.sin_detalle ? `Esta tabla suma ${soles(Math.abs(datos.sin_detalle))} ${datos.sin_detalle > 0 ? 'menos' : 'más'} que las ventas netas: hay ventas antiguas cuyo detalle de productos falta o no coincide con el total.` : null}>
        {datos.productos.length > 0 && (
          <div className="flex flex-wrap gap-2 px-5 pb-4">
            <Buscador valor={busqueda} onCambio={setBusqueda} placeholder="Nombre o código" />
            <Selector aria-label="Familia" valor={familia} onCambio={setFamilia} className="w-full sm:w-auto">
              <option value="">Todas las familias</option>
              {datos.familias.map((f) => <option key={f.familia} value={f.familia}>{f.familia}</option>)}
            </Selector>
          </div>
        )}
        <Tabla nombre="Ventas por producto" filas={filas} claveFila={(f) => f.cod}
          vacio={datos.productos.length ? 'Ningún producto coincide con tu búsqueda.' : 'No se vendieron productos en este periodo.'} columnas={[
            { clave: 'producto', titulo: 'Producto', ancho: '42%', celda: (f) => (
              <span className="flex items-center gap-3 text-left">
                <FotoArticulo nombre={f.producto} familia={f.familia} className="h-10 w-10" dibujo="h-7 w-7" />
                <span className="min-w-0">{f.producto ?? 'Producto sin ficha'} <span className="block text-sm font-normal text-slate-600">{f.codigo}</span></span>
              </span>
            ) },
            { clave: 'cantidad', titulo: 'Cantidad', tipo: 'numero' },
            { clave: 'neto', titulo: 'Ventas netas', tipo: 'soles', total: soles(suma('neto')), principal: true,
              celda: (f) => <>{soles(f.neto)}{f.devuelto > 0 && <span className="block text-sm font-normal text-slate-600">Ya sin {soles(f.devuelto)} devueltos</span>}</> },
            { clave: 'parte', titulo: 'Parte del total', orden: false, ancha: true, ancho: '24%', soloAncha: true, celda: (f) => <Proporcion valor={parte(f.neto, total)} barra={parte(f.neto, mayor)} /> },
          ]} />
      </Panel>
      <Panel titulo="Por familia" lista className="xl:sticky xl:top-[88px]" accion={<Exportar href={exportar('familias')} />}>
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
