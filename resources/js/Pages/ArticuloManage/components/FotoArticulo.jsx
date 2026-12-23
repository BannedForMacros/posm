// Foto del artículo: miniatura para listas, campo del formulario y subida al servidor.
import React, { useRef, useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { Boton, Ilustracion, TextoError, ilustracionDe } from '@/Components/kit';
import { foco } from '@/Components/kit/base';
import { cn } from '@/lib/utils';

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
    return { ok: false, message: data.errors?.foto?.[0] || `No se pudo guardar la foto (error ${r.status}).` };
  } catch {
    return { ok: false, message: 'No se pudo conectar con el servidor.' };
  }
};

/** Foto del artículo o, si no hay, la ilustración que mejor describe su nombre (o su familia). */
export const Miniatura = ({ src, nombre = '', familia = '', className = 'h-11 w-11' }) => {
  const [rota, setRota] = useState(null);
  return (
    <span className={cn('grid shrink-0 place-items-center overflow-hidden rounded-lg bg-slate-100', className)}>
      {src && rota !== src ? (
        <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" onError={() => setRota(src)} />
      ) : (
        <Ilustracion tipo={ilustracionDe(nombre, familia)} className="h-[72%] w-[72%]" />
      )}
    </span>
  );
};

/**
 * Celda principal de toda lista de artículos: foto, nombre y lo secundario debajo.
 * Con `onAbrir` el nombre es un botón. `children` va debajo del detalle (p. ej. lo que en el celular no cabe en otra columna).
 */
export const CeldaArticulo = ({ nombre, familia, src, detalle, onAbrir, children, className }) => (
  <div className={cn('flex min-w-0 items-center gap-3 py-0.5', className)}>
    <Miniatura src={src} nombre={nombre} familia={familia} />
    <div className="min-w-0">
      <p className="line-clamp-3 break-words font-semibold leading-snug text-slate-950 sm:line-clamp-2">{onAbrir ? <button type="button" onClick={onAbrir} className={cn('rounded text-left font-semibold', foco)}>{nombre}</button> : nombre}</p>
      {detalle && <p className="mt-0.5 text-sm text-slate-600">{detalle}</p>}
      {children}
    </div>
  </div>
);

/** @param src foto a mostrar (la nueva o la guardada); null = sin foto */
const CampoFoto = ({ src, nombre, familia, onElegir, onQuitar, procesando, deshabilitado, error }) => {
  const entrada = useRef(null);
  return (
    <div className="flex items-start gap-4 sm:flex-col sm:gap-3">
      <Miniatura src={src} nombre={nombre} familia={familia} className="h-24 w-24 rounded-tarjeta sm:h-auto sm:w-full sm:aspect-square" />
      <div className="min-w-0 flex-1 sm:w-full">
        <div className="flex flex-wrap gap-2 sm:flex-col">
          <Boton tamano="sm" icono={ImagePlus} disabled={deshabilitado} cargando={procesando} onClick={() => entrada.current?.click()}>
            {procesando ? 'Preparando' : src ? 'Cambiar foto' : 'Agregar foto'}
          </Boton>
          {src && <Boton tamano="sm" variante="suave" icono={Trash2} disabled={procesando || deshabilitado} onClick={onQuitar} className="hover:bg-red-50 hover:text-red-700">Quitar foto</Boton>}
        </div>
        {error
          ? <TextoError>{error}</TextoError>
          : <p className="mt-2 text-sm text-slate-600">{src ? 'Así se verá al vender.' : 'Opcional. Sin foto se usa un dibujo.'}</p>}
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
