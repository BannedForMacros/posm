// Ficha del artículo: lo que se consulta sin entrar a editar.
import React from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { Boton, Insignia, Modal } from '@/Components/kit';
import { cantidad, codigoVisible, etiquetaUnidad, nombresFamilia, unidadDe } from '../utils/articulo';
import { Miniatura, urlFoto } from './FotoArticulo';

const Dato = ({ nombre, children }) => (
  <div className="min-w-0">
    <dt className="text-sm text-slate-600">{nombre}</dt>
    <dd className="mt-0.5 break-words font-medium text-slate-950">{children || <span className="font-normal text-slate-500">Sin dato</span>}</dd>
  </div>
);

export const ViewModal = ({ isOpen, onClose, articulo, familias = [], unidades = [], onEditar, onEliminar }) => {
  const { familia, subfamilia } = nombresFamilia(familias, articulo);
  const minimo = Number(articulo?.stockminimo ?? 0);
  const maximo = Number(articulo?.stockmaximo ?? 0);
  return (
    <Modal abierto={isOpen} onCerrar={onClose} titulo="Ficha del artículo" pie={(
      <>
        {onEliminar && <Boton variante="suave" icono={Trash2} onClick={onEliminar} className="hover:bg-red-50 hover:text-red-700 sm:mr-auto">Eliminar</Boton>}
        <Boton onClick={onClose}>Cerrar</Boton>
        {onEditar && <Boton variante="primario" icono={Pencil} onClick={onEditar}>Editar</Boton>}
      </>
    )}>
      {articulo && (
        <>
          <div className="flex items-center gap-4">
            <Miniatura src={urlFoto(articulo)} nombre={articulo.nombrearticulo} familia={familia} className="h-24 w-24 rounded-tarjeta" />
            <div className="min-w-0">
              <h3 className="text-xl font-bold leading-snug tracking-tight text-slate-950">{articulo.nombrearticulo}</h3>
              <p className="mt-1 text-slate-600">Código {codigoVisible(articulo)}</p>
              {Number(articulo.estado ?? 1) !== 1 && <Insignia className="mt-2">Inactivo</Insignia>}
            </div>
          </div>
          <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-slate-200 pt-5">
            <Dato nombre="Familia">{familia}</Dato>
            <Dato nombre="Subfamilia">{subfamilia}</Dato>
            <Dato nombre="Código de barras">{articulo.codbarra}</Dato>
            <Dato nombre="Unidad de medida">{etiquetaUnidad(unidadDe(unidades, articulo.codunidad))}</Dato>
            <Dato nombre="Nombre en el ticket">{articulo.nombrecorto}</Dato>
            <Dato nombre="Stock mínimo y máximo">{minimo || maximo ? `${cantidad(minimo)} mínimo · ${maximo ? `${cantidad(maximo)} máximo` : 'sin máximo'}` : ''}</Dato>
          </dl>
        </>
      )}
    </Modal>
  );
};
