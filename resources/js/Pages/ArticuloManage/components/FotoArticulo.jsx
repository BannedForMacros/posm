// Foto del artículo: miniatura para listas, campo del formulario y subida al servidor.
import React, { useRef, useState } from 'react';
import { ImagePlus, Package, Trash2 } from 'lucide-react';

const LADO_MAXIMO = 800;

/** URL de la foto subida desde la web. `foto` puede traer rutas antiguas de otro sistema: esas no se sirven. */
export const urlFoto = (art) =>
  art?.foto?.startsWith('articulos/')
    // El nombre del archivo cambia con cada foto: evita ver la anterior guardada en el navegador.
    ? `/api/articulos-manage/${art.codarticulo}/foto?v=${encodeURIComponent(art.foto.split('/').pop())}`
    : null;

/** Achica la foto a 800 px por lado y la convierte a JPEG: las del celular pesan varios MB. */
export const reducirFoto = async (archivo) => {
  const url = URL.createObjectURL(archivo);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const escala = Math.min(1, LADO_MAXIMO / Math.max(img.naturalWidth, img.naturalHeight));
    const lienzo = document.createElement('canvas');
    lienzo.width = Math.max(1, Math.round(img.naturalWidth * escala));
    lienzo.height = Math.max(1, Math.round(img.naturalHeight * escala));
    const ctx = lienzo.getContext('2d');
    ctx.fillStyle = '#fff'; // JPEG no tiene transparencia: sin esto el fondo saldría negro
    ctx.fillRect(0, 0, lienzo.width, lienzo.height);
    ctx.drawImage(img, 0, 0, lienzo.width, lienzo.height);
    const blob = await new Promise((listo) => lienzo.toBlob(listo, 'image/jpeg', 0.85));
    if (!blob) throw new Error('sin imagen');
    return blob;
  } catch {
    throw new Error('No se pudo leer esa foto. Usa una imagen JPG, PNG o WebP.');
  } finally {
    URL.revokeObjectURL(url);
  }
};

/** Sube (`blob`) o quita (`blob` null) la foto. Devuelve { ok, data, message }. */
export const enviarFoto = async (codarticulo, blob) => {
  const opciones = { method: blob ? 'POST' : 'DELETE', headers: { Accept: 'application/json' } };
  if (blob) {
    opciones.body = new FormData();
    opciones.body.append('foto', blob, 'foto.jpg');
  }
  try {
    const r = await fetch(`/api/articulos-manage/${codarticulo}/foto`, opciones);
    const data = await r.json().catch(() => ({}));
    if (r.ok) return { ok: true, data: data.data };
    if (r.status === 413) return { ok: false, message: 'La foto es demasiado pesada.' };
    if (r.status === 419 || r.status === 401) return { ok: false, message: 'Tu sesión venció. Recarga la página.' };
    return { ok: false, message: data.errors?.foto?.[0] || `Error ${r.status} del servidor.` };
  } catch {
    return { ok: false, message: 'No se pudo conectar con el servidor.' };
  }
};

export const Miniatura = ({ src, className = 'h-10 w-10' }) => {
  const [rota, setRota] = useState(null);
  return (
    <span className={`flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50 ${className}`}>
      {src && rota !== src ? (
        <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" onError={() => setRota(src)} />
      ) : (
        <Package className="h-1/2 w-1/2 text-slate-300" aria-hidden="true" />
      )}
    </span>
  );
};

/** @param src foto a mostrar (la nueva o la guardada); null = sin foto */
const CampoFoto = ({ src, onElegir, onQuitar, procesando, deshabilitado, error }) => {
  const entrada = useRef(null);
  const boton =
    'inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-marca-500/40 disabled:opacity-60';
  return (
    <div className="mb-4 flex items-center gap-4">
      <Miniatura src={src} className="h-20 w-20" />
      <div className="min-w-0">
        <span className="text-sm font-medium text-slate-700">Foto</span>
        <div className="mt-1 flex flex-wrap gap-2">
          <button
            type="button"
            className={`${boton} text-slate-700 hover:bg-slate-50`}
            disabled={procesando || deshabilitado}
            onClick={() => entrada.current?.click()}
          >
            <ImagePlus className="h-4 w-4" />
            {procesando ? 'Preparando…' : src ? 'Cambiar foto' : 'Elegir foto'}
          </button>
          {src && (
            <button
              type="button"
              className={`${boton} text-red-600 hover:bg-red-50`}
              disabled={procesando || deshabilitado}
              onClick={onQuitar}
            >
              <Trash2 className="h-4 w-4" /> Quitar
            </button>
          )}
        </div>
        {error ? (
          <p className="mt-1 text-sm text-red-600" role="alert">{error}</p>
        ) : (
          <p className="mt-1 text-xs text-slate-500">Opcional. Ayuda a reconocer el artículo al vender.</p>
        )}
        <input
          ref={entrada}
          type="file"
          accept="image/*"
          className="hidden"
          aria-label="Foto del artículo"
          onChange={(e) => {
            const archivo = e.target.files?.[0];
            e.target.value = ''; // permite volver a elegir el mismo archivo
            if (archivo) onElegir(archivo);
          }}
        />
      </div>
    </div>
  );
};

export default CampoFoto;
