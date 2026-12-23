// Modal de crear/editar artículo con validación inline (navegador + servidor).
import React, { useEffect, useRef, useState } from 'react';
import Modal from '@/Components/ui/Modal';
import ArticuloForm, { PieFormulario } from './ArticuloForm';
import CampoFoto, { enviarFoto, reducirFoto, urlFoto } from './FotoArticulo';
import { guardarArticulo, obtenerCodigoSugerido, useUnidadesMedida, validarArticulo } from '../utils/articulo';

const VACIO = {
  codigo: '',
  nombrearticulo: '',
  nombrecorto: '',
  codbarra: '',
  codfamilia: '',
  codsubfamilia: '',
  stockminimo: '',
  stockmaximo: '',
  codunidad: '1', // unidad (NIU)
};

const aFormulario = (art) => ({
  ...VACIO,
  ...Object.fromEntries(Object.keys(VACIO).map((k) => [k, art?.[k] ?? ''])),
  // numeric(12,4) llega como "2.0000": se muestra limpio.
  stockminimo: art?.stockminimo != null && Number(art.stockminimo) !== 0 ? String(Number(art.stockminimo)) : '',
  stockmaximo: art?.stockmaximo != null && Number(art.stockmaximo) !== 0 ? String(Number(art.stockmaximo)) : '',
  codunidad: String(art?.codunidad ?? 1),
  estado: art?.estado ?? 1,
});

/**
 * @param articulo  null = crear; objeto = editar
 * @param inicial   valores iniciales al crear (p. ej. nombre escrito en un buscador)
 * @param onGuardado (articuloGuardado, mensaje) => void
 */
const ArticuloModal = ({ isOpen, onClose, articulo = null, inicial = null, familias, cargandoFamilias, onGuardado }) => {
  const editando = Boolean(articulo);
  const [valores, setValores] = useState(VACIO);
  const [errores, setErrores] = useState({});
  const [guardando, setGuardando] = useState(false);
  const [sugerido, setSugerido] = useState('');
  const [errorGeneral, setErrorGeneral] = useState('');
  const [fotoNueva, setFotoNueva] = useState(null); // { blob, url } ya reducida
  const [quitarFoto, setQuitarFoto] = useState(false);
  const [procesandoFoto, setProcesandoFoto] = useState(false);
  const [errorFoto, setErrorFoto] = useState('');
  // Artículo que YA se guardó pero cuya foto falló: reintentar solo envía la foto.
  const [guardado, setGuardado] = useState(null); // { data, message, fallo }
  const eleccion = useRef(0);
  const { unidades, cargando: cargandoUnidades, error: errorUnidades, recargar: recargarUnidades } =
    useUnidadesMedida(isOpen, { refrescar: true });

  useEffect(() => {
    if (!isOpen) return;
    setValores(editando ? aFormulario(articulo) : { ...VACIO, ...(inicial ?? {}) });
    setErrores({});
    setErrorGeneral('');
    setSugerido('');
    eleccion.current += 1; // descarta una foto que aún se preparaba para el artículo anterior
    setFotoNueva(null);
    setQuitarFoto(false);
    setProcesandoFoto(false);
    setErrorFoto('');
    setGuardado(null);
    if (!editando) obtenerCodigoSugerido().then(setSugerido);
    // Solo al abrir (o cambiar de artículo): `inicial` suele ser un objeto nuevo en cada render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, articulo]);

  // Libera la vista previa al cambiarla o cerrar.
  useEffect(() => () => { if (fotoNueva) URL.revokeObjectURL(fotoNueva.url); }, [fotoNueva]);

  const fotoGuardada = editando ? urlFoto(articulo) : null;
  const fotoVisible = fotoNueva?.url ?? (quitarFoto ? null : fotoGuardada);

  const elegirFoto = async (archivo) => {
    const turno = ++eleccion.current;
    setProcesandoFoto(true);
    setErrorFoto('');
    try {
      const blob = await reducirFoto(archivo);
      if (turno !== eleccion.current) return;
      setFotoNueva({ blob, url: URL.createObjectURL(blob) });
      setQuitarFoto(false);
    } catch (err) {
      if (turno === eleccion.current) setErrorFoto(err.message);
    } finally {
      if (turno === eleccion.current) setProcesandoFoto(false);
    }
  };

  const alQuitarFoto = () => {
    setErrorFoto('');
    setFotoNueva(null);
    setQuitarFoto(Boolean(fotoGuardada));
  };

  const onCambio = (campo, valor) => {
    setValores((prev) => ({ ...prev, [campo]: valor }));
    // El error de un campo desaparece en cuanto se corrige.
    setErrores((prev) => (prev[campo] ? { ...prev, [campo]: undefined } : prev));
  };

  const guardar = async (e) => {
    e?.preventDefault();
    if (guardando || procesandoFoto) return;

    let articuloListo = guardado;
    if (!articuloListo) {
      const locales = validarArticulo(valores);
      if (Object.keys(locales).length) {
        setErrores(locales);
        return;
      }
      setGuardando(true);
      setErrorGeneral('');
      const res = await guardarArticulo(valores, { id: editando ? articulo.codarticulo : undefined });
      if (!res.ok) {
        setGuardando(false);
        setErrores(res.errors ?? {});
        if (!res.errors || Object.keys(res.errors).length === 0) setErrorGeneral(res.message);
        return;
      }
      articuloListo = { data: res.data, message: res.message };
    }

    let { data } = articuloListo;
    if (fotoNueva || quitarFoto) {
      setGuardando(true);
      setErrorFoto('');
      const res = await enviarFoto(data.codarticulo, fotoNueva?.blob ?? null);
      if (!res.ok) {
        setGuardando(false);
        setGuardado({ ...articuloListo, fallo: fotoNueva ? 'subir' : 'quitar' });
        setErrorFoto(res.message);
        return;
      }
      data = res.data ?? { ...data, foto: null };
    }
    setGuardando(false);
    onGuardado?.(data, articuloListo.message);
  };

  // El artículo ya existe: cerrar equivale a terminar, para que la lista (o la compra) lo tome.
  const terminarSinFoto = () => onGuardado?.(guardado.data, `${guardado.message}. La foto no se cambió.`);

  const cerrar = () => {
    if (guardando) return;
    if (guardado) terminarSinFoto();
    else onClose?.();
  };

  const campoFoto = (
    <CampoFoto
      src={fotoVisible}
      onElegir={elegirFoto}
      onQuitar={alQuitarFoto}
      procesando={procesandoFoto}
      deshabilitado={guardando}
      error={errorFoto}
    />
  );

  return (
    <Modal isOpen={isOpen} onClose={cerrar} title={editando ? 'Editar artículo' : 'Nuevo artículo'}>
      {guardado ? (
        <div className="p-1">
          <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900" role="alert">
            <p className="font-semibold">
              {editando ? 'Los cambios del artículo se guardaron' : 'El artículo se creó'}, pero la foto no se pudo{' '}
              {guardado.fallo}.
            </p>
            <p>Puedes reintentar solo la foto{editando ? '.' : ': el artículo no se creará de nuevo.'}</p>
          </div>
          {campoFoto}
          <div className="mt-6 flex justify-end gap-3 border-t pt-4">
            <button
              type="button"
              onClick={terminarSinFoto}
              disabled={guardando}
              className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-50 disabled:opacity-60"
            >
              {editando ? 'Cerrar sin cambiar la foto' : 'Continuar sin foto'}
            </button>
            <button
              type="button"
              onClick={guardar}
              disabled={guardando || procesandoFoto || !(fotoNueva || quitarFoto)}
              className="h-10 rounded-lg bg-marca-600 px-5 text-sm font-semibold text-white shadow-sm transition-[background-color,transform] duration-150 ease-out hover:bg-marca-700 active:scale-[0.98] disabled:opacity-60"
            >
              {guardando ? 'Enviando…' : 'Reintentar foto'}
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={guardar} noValidate className="p-1">
          {errorGeneral && (
            <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
              {errorGeneral}
            </div>
          )}
          {campoFoto}
          <ArticuloForm
            valores={valores}
            onCambio={onCambio}
            errores={errores}
            familias={familias}
            unidades={unidades}
            cargandoUnidades={cargandoUnidades}
            errorUnidades={errorUnidades}
            onReintentarUnidades={() => recargarUnidades(true)}
            cargandoFamilias={cargandoFamilias}
            codigoSugerido={sugerido}
            modo={editando ? 'editar' : 'crear'}
          />
          <PieFormulario
            onCancelar={cerrar}
            onGuardar={guardar}
            guardando={guardando}
            textoGuardar={editando ? 'Guardar cambios' : 'Crear artículo'}
          />
        </form>
      )}
    </Modal>
  );
};

export default ArticuloModal;
