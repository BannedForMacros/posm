// Documento de almacén completo: quién, cuándo, por qué y qué artículos entraron o salieron.
import React, { useCallback, useEffect, useState } from 'react';
import { AvisoError, Boton, Esqueleto, Modal } from '@/Components/kit';
import { CeldaArticulo, urlFoto } from '@/Pages/ArticuloManage/components/FotoArticulo';
import { cantidad, codigoVisible, contar, nombresFamilia } from '@/Pages/ArticuloManage/utils/articulo';
import { fecha, hora, traer } from '@/Pages/Inventario/utils/stock';
import { CantidadMovida, IconoMovimiento, origenDe, tipoDe } from './TipoMovimiento';

const soles = (v) => `S/ ${Number(v).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const Dato = ({ nombre, children }) => (
  <div className="min-w-0">
    <dt className="text-sm text-slate-600">{nombre}</dt>
    <dd className="mt-0.5 break-words font-medium text-slate-950">{children}</dd>
  </div>
);

/** @param documento fila de la lista (basta con su id); el detalle se pide al abrir. */
export default function ViewDocModal({ isOpen, onClose, documento, familias = [] }) {
  const [doc, setDoc] = useState(null);
  const [error, setError] = useState('');
  const id = documento?.id;

  const cargar = useCallback(async () => {
    setDoc(null);
    setError('');
    try {
      setDoc(await traer(`/api/warehouse-documents/${id}`, 'No se pudo abrir el documento.'));
    } catch (e) {
      setError(e.message);
    }
  }, [id]);
  useEffect(() => { if (isOpen && id) cargar(); }, [isOpen, id, cargar]);

  const base = doc?.id === id ? doc : documento;
  const detalles = doc?.detalles ?? [];
  const total = detalles.reduce((s, d) => s + Number(d.cantidad) * Number(d.precio_unitario), 0);
  const origen = origenDe(base);

  return (
    <Modal abierto={isOpen} onCerrar={onClose} titulo="Documento de almacén" pie={<Boton onClick={onClose}>Cerrar</Boton>}>
      {base && (
        <>
          <div className="flex items-center gap-4">
            <IconoMovimiento tipo={base.tipo_movimiento} className="h-14 w-14 rounded-tarjeta" />
            <div className="min-w-0">
              <h3 className="text-xl font-bold leading-snug tracking-tight text-slate-950">{tipoDe(base.tipo_movimiento).nombre}{base.operacion?.descripcion && ` por ${base.operacion.descripcion.toLowerCase()}`}</h3>
              <p className="text-slate-600">Documento n.º {base.id}</p>
            </div>
          </div>
          {error ? <AvisoError onReintentar={cargar} className="mt-5">{error}</AvisoError> : !doc ? (
            <div className="mt-5 space-y-3" role="status" aria-label="Cargando"><Esqueleto className="h-14" /><Esqueleto className="h-12" /><Esqueleto className="h-12" /></div>
          ) : (
            <>
              <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-slate-200 pt-5">
                <Dato nombre="Fecha">{fecha(doc.fecha)}, <span className="whitespace-nowrap">{hora(doc.fecha)}</span></Dato>
                <Dato nombre="Almacén"><span className="inline-block first-letter:uppercase">{doc.almacen?.nombre ?? 'Sin almacén'}</span></Dato>
                <Dato nombre="Registrado por">{doc.user?.name ?? 'Sin usuario'}</Dato>
                {origen && <Dato nombre="Viene de">{origen}</Dato>}
              </dl>
              <h4 className="mt-6 border-t border-slate-200 pt-5 font-semibold text-slate-950">{contar(detalles.length, 'artículo')}</h4>
              <ul className="mt-1 divide-y divide-slate-100">
                {detalles.map((d) => (
                  <li key={d.id} className="flex items-center justify-between gap-4 py-2.5">
                    <CeldaArticulo nombre={d.articulo?.nombrearticulo ?? `Artículo ${d.cod_articulo}`} familia={nombresFamilia(familias, d.articulo).familia} src={urlFoto(d.articulo)} detalle={`Código ${codigoVisible(d.articulo) || d.cod_articulo}`} />
                    <div className="shrink-0 text-right">
                      <CantidadMovida tipo={doc.tipo_movimiento} valor={d.cantidad} className="text-lg" />
                      <p className="text-sm text-slate-600">{Number(d.precio_unitario) > 0 ? <>× {soles(d.precio_unitario)}</> : 'Sin precio'}</p>
                    </div>
                  </li>
                ))}
              </ul>
              {total > 0 && (
                <p className="mt-2 flex items-baseline justify-between gap-4 border-t border-slate-200 pt-4 text-slate-600">
                  <span>{cantidad(detalles.reduce((s, d) => s + Number(d.cantidad), 0))} en total</span>
                  <span className="text-lg font-bold tabular-nums text-slate-950">{soles(total)}</span>
                </p>
              )}
            </>
          )}
        </>
      )}
    </Modal>
  );
}
