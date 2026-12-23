// Nueva lista de precios: nombre, precios copiados de otra lista (opcional) y ajuste artículo por artículo.
import React, { useEffect, useMemo, useState } from 'react';
import { Copy, PackageOpen, SearchX } from 'lucide-react';
import { AvisoError, Boton, Buscador, Campo, Esqueleto, Modal, Selector, Vacio, claseInput, confirmar, toast } from '@/Components/kit';
import { CampoCifra } from '@/Pages/ArticuloManage/components/EdicionEnLista';
import { CeldaArticulo, urlFoto } from '@/Pages/ArticuloManage/components/FotoArticulo';
import { codigoVisible, coincideArticulo, contar, nombresFamilia } from '@/Pages/ArticuloManage/utils/articulo';
import { cargarDetalle, crearLista } from '../hooks/useListaPrecios';

const TOPE = 150; // filas dibujadas a la vez; para el resto, el buscador

const CreateModal = ({ isOpen, onClose, onCreated, listas, articulos, cargando, familias }) => {
  const [nombre, setNombre] = useState('');
  const [precios, setPrecios] = useState({}); // { codarticulo: '12.50' }
  const [origen, setOrigen] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [errorNombre, setErrorNombre] = useState('');
  const [error, setError] = useState('');
  const [copiados, setCopiados] = useState(null); // cuántos precios trajo la última copia
  const [ocupado, setOcupado] = useState(''); // 'copiar' | 'guardar'

  useEffect(() => {
    if (!isOpen) return;
    setNombre('');
    setPrecios({});
    setOrigen('');
    setCopiados(null);
    setBusqueda('');
    setErrorNombre('');
    setError('');
  }, [isOpen]);

  const visibles = useMemo(() => articulos.filter((a) => coincideArticulo(a, busqueda)), [articulos, busqueda]);
  const conPrecio = articulos.filter((a) => Number(precios[a.codarticulo]) > 0).length;

  const copiar = async () => {
    if (conPrecio && !(await confirmar({ titulo: '¿Reemplazar los precios?', texto: 'Los precios que ya escribiste se cambiarán por los de la lista elegida.', confirmar: 'Reemplazar precios', peligro: false }))) return;
    setOcupado('copiar');
    setError('');
    try {
      const filas = await cargarDetalle(origen);
      const vigentes = new Set(articulos.map((a) => a.codarticulo));
      const traidos = filas.filter((f) => vigentes.has(f.codarticulo));
      setPrecios((p) => ({ ...p, ...Object.fromEntries(traidos.map((f) => [f.codarticulo, Number(f.precio_publico) ? Number(f.precio_publico).toFixed(2) : ''])) }));
      setCopiados(traidos.length);
    } catch (e) {
      setError(e.message);
    } finally {
      setOcupado('');
    }
  };

  const crear = async () => {
    if (!nombre.trim()) return setErrorNombre('Escribe el nombre de la lista.');
    setOcupado('guardar');
    setError('');
    try {
      const { id } = await crearLista(nombre, articulos.map((a) => ({ cod_articulo: a.codarticulo, precio: Number(precios[a.codarticulo]) || 0 })));
      toast('Lista de precios creada');
      onCreated(id);
    } catch (e) {
      setError(e.message);
    } finally {
      setOcupado('');
    }
  };

  return (
    <Modal
      abierto={isOpen}
      onCerrar={onClose}
      bloqueado={Boolean(ocupado)}
      ancho="lg"
      titulo="Nueva lista de precios"
      detalle={cargando ? null : `${conPrecio} de ${contar(articulos.length, 'artículo')} con precio`}
      pie={(
        <>
          <Boton onClick={onClose} disabled={Boolean(ocupado)}>Cancelar</Boton>
          <Boton variante="primario" onClick={crear} cargando={ocupado === 'guardar'} disabled={cargando || !articulos.length || ocupado === 'copiar'}>Crear lista</Boton>
        </>
      )}
    >
      {error && <AvisoError className="mb-4">{error}</AvisoError>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Nombre de la lista" error={errorNombre}>
          <input data-autofocus autoComplete="off" maxLength={100} placeholder="Ej. Mayorista" className={claseInput(errorNombre)} value={nombre} onChange={(e) => { setNombre(e.target.value); setErrorNombre(''); }} />
        </Campo>
        {listas.length > 0 && (
          <div>
            <label htmlFor="lista-origen" className="text-sm font-medium text-slate-800">Copiar precios de otra lista <span className="font-normal text-slate-600">(opcional)</span></label>
            <div className="mt-1.5 flex gap-2">
              <Selector id="lista-origen" valor={origen} onCambio={(v) => { setOrigen(v); setCopiados(null); }} className="min-w-0 flex-1">
                <option value="">Elige una lista</option>
                {listas.map((l) => <option key={l.id} value={l.id}>{l.nombre}{Number(l.estado) === 1 ? '' : ' (inactiva)'}</option>)}
              </Selector>
              <Boton icono={Copy} onClick={copiar} disabled={!origen || ocupado === 'guardar'} cargando={ocupado === 'copiar'}>Copiar</Boton>
            </div>
            {copiados !== null && <p role="status" className="mt-1.5 text-sm text-slate-600">{copiados ? `Se ${copiados === 1 ? 'copió' : 'copiaron'} ${contar(copiados, 'precio')}. Puedes ajustarlos abajo.` : 'Esa lista no tiene precios que copiar.'}</p>}
          </div>
        )}
      </div>

      <div className="mt-6 flex flex-wrap items-end justify-between gap-3 border-t border-slate-200 pt-5">
        <div>
          <h3 className="font-semibold text-slate-950">Precios</h3>
          <p className="text-sm text-slate-600">Lo que dejes en blanco queda sin precio; puedes completarlo después.</p>
        </div>
        <Buscador valor={busqueda} onCambio={setBusqueda} placeholder="Buscar artículo" className="sm:w-64" />
      </div>

      {cargando ? (
        <div className="mt-4 space-y-3">{Array.from({ length: 5 }).map((_, i) => <Esqueleto key={i} className="h-12" />)}</div>
      ) : visibles.length ? (
        <ul className="mt-3 divide-y divide-slate-100">
          {visibles.slice(0, TOPE).map((a) => {
            const { familia } = nombresFamilia(familias, a);
            return (
              <li key={a.codarticulo} className="flex items-center justify-between gap-4 py-2">
                <CeldaArticulo nombre={a.nombrearticulo} familia={familia} src={urlFoto(a)} detalle={`Código ${codigoVisible(a)}`} />
                <CampoCifra serie="precio-nuevo" decimales={2} prefijo="S/" etiqueta={`Precio de ${a.nombrearticulo}`} placeholder="0.00" className="w-28 shrink-0 sm:w-32"
                  valor={precios[a.codarticulo] ?? ''} onCambio={(v) => setPrecios((p) => ({ ...p, [a.codarticulo]: v }))} />
              </li>
            );
          })}
        </ul>
      ) : (
        <Vacio icono={busqueda ? SearchX : PackageOpen} titulo={busqueda ? 'Sin coincidencias' : 'Aún no hay artículos'} detalle={busqueda ? 'Prueba con otra palabra.' : 'Crea primero tus artículos y vuelve para ponerles precio.'} className="py-10" />
      )}
      {visibles.length > TOPE && <p className="mt-3 text-sm text-slate-600">Se muestran {TOPE} de {visibles.length}. Usa el buscador para llegar a los demás.</p>}
    </Modal>
  );
};

export default CreateModal;
