// Utilidades de las listas de caja. El tema de la tabla es el del kit.
export { estilosTabla } from '@/Components/kit/Tabla';

/** Para buscar sin importar tildes ni mayúsculas. */
export const normalizar = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export const contienePalabras = (texto, busqueda) => {
  const t = normalizar(texto);
  return normalizar(busqueda).split(/\s+/).filter(Boolean).every((p) => t.includes(p));
};
