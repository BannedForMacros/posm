// Elige el artículo de una línea. Si no existe se crea aquí mismo y queda elegido.
import React, { useEffect, useMemo, useState } from 'react';
import { PackageSearch, Plus } from 'lucide-react';
import { Boton, Vacio } from '@/Components/kit';
import { codigoVisible, coincideArticulo } from '@/Pages/ArticuloManage/utils/articulo';
import CreateArticuloModal from './CreateArticuloModal';
import { FotoArticulo } from './Lista';
import VentanaBuscar from './VentanaBuscar';

const BuscarArticulo = ({ abierto, onCerrar, onElegir, catalogo }) => {
  const [texto, setTexto] = useState('');
  const [creando, setCreando] = useState(false);
  const { datos, cargando, error, recargar } = catalogo;
  useEffect(() => { if (abierto) { setTexto(''); setCreando(false); recargar(); } }, [abierto, recargar]);
  const filas = useMemo(() => datos.filter((a) => coincideArticulo(a, texto)), [datos, texto]);
  // Lo escrito sirve de nombre inicial, salvo que parezca un código.
  const escrito = texto.trim();
  const inicial = escrito && !/^[A-Z0-9\-_./]+$/.test(escrito) ? { nombrearticulo: escrito } : null;
  const nuevo = <Boton icono={Plus} className="shrink-0" onClick={() => setCreando(true)}>Nuevo artículo</Boton>;

  const alCrear = async (articulo) => {
    setCreando(false);
    await recargar();
    if (articulo) onElegir(articulo);
  };

  return (
    <VentanaBuscar abierto={abierto} onCerrar={onCerrar} titulo="Elegir artículo" placeholder="Nombre, código o código de barras" texto={texto} onTexto={setTexto}
      filas={filas} clave={(a) => a.codarticulo} onElegir={onElegir} cargando={cargando} error={error} onReintentar={recargar} accion={nuevo}
      fila={(a) => (
        <>
          <FotoArticulo articulo={a} nombre={a.nombrearticulo} />
          <div className="min-w-0">
            <p className="break-words font-medium text-slate-950">{a.nombrearticulo || a.nombrecorto}</p>
            <p className="text-sm text-slate-600">Código {codigoVisible(a)}{a.codbarra && `, barras ${a.codbarra}`}</p>
          </div>
        </>
      )}
      vacio={<Vacio icono={PackageSearch} titulo={datos.length ? 'Ningún artículo coincide' : 'Aún no hay artículos'} detalle="Créalo con “Nuevo artículo” y quedará puesto en la compra." />}>
      <CreateArticuloModal inicial={inicial} isOpen={creando} onClose={() => setCreando(false)} onCreated={alCrear} />
    </VentanaBuscar>
  );
};

export default BuscarArticulo;
