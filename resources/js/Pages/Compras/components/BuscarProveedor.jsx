import React, { useEffect, useMemo, useState } from 'react';
import { SearchX, Truck } from 'lucide-react';
import { Vacio } from '@/Components/kit';
import { contienePalabras } from '@/Pages/Caja/utils/tabla';
import { useLista } from '../hooks/useCompras';
import { DosLineas } from './Lista';
import VentanaBuscar from './VentanaBuscar';

const BuscarProveedor = ({ abierto, onCerrar, onElegir }) => {
  const [texto, setTexto] = useState('');
  const { datos, cargando, error, recargar } = useLista('/api/proveedores', abierto);
  useEffect(() => { if (abierto) setTexto(''); }, [abierto]);
  const filas = useMemo(() => datos.filter((p) => contienePalabras(`${p.ruc} ${p.razon_social}`, texto)), [datos, texto]);

  return (
    <VentanaBuscar abierto={abierto} onCerrar={onCerrar} titulo="Elegir proveedor" placeholder="RUC o razón social" texto={texto} onTexto={setTexto}
      filas={filas} clave={(p) => p.id} onElegir={onElegir} cargando={cargando} error={error} onReintentar={recargar}
      fila={(p) => <DosLineas titulo={p.razon_social} detalle={`RUC ${p.ruc}${p.direccion ? `, ${p.direccion}` : ''}`} />}
      vacio={(
        <Vacio icono={datos.length ? SearchX : Truck} titulo={datos.length ? 'Ningún proveedor coincide' : 'Aún no hay proveedores'} detalle="Regístralo en Proveedores y vuelve a abrir esta ventana.">
          <a href="/proveedores" target="_blank" rel="noopener" className="font-semibold text-marca-700 underline">Abrir Proveedores en otra pestaña</a>
        </Vacio>
      )} />
  );
};

export default BuscarProveedor;
