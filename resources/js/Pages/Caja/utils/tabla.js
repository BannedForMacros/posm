// Tabla en escritorio de las pantallas de caja: texto de 15 px y encabezado negro.
import { customStyles } from '@/Pages/ArticuloManage/styles/tableStyles';

export const estilosTabla = {
  ...customStyles,
  headRow: { style: { ...customStyles.headRow.style, backgroundColor: '#020617', fontSize: '15px' } },
  headCells: { style: { fontSize: '15px', paddingLeft: '12px', paddingRight: '12px' } },
  rows: { ...customStyles.rows, style: { ...customStyles.rows.style, fontSize: '15px', color: '#0f172a', minHeight: '56px' } },
  cells: { style: { paddingLeft: '12px', paddingRight: '12px' } },
  pagination: { style: { fontSize: '15px', color: '#334155' } },
};

/** Para buscar sin importar tildes ni mayúsculas. */
export const normalizar = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export const contienePalabras = (texto, busqueda) => {
  const t = normalizar(texto);
  return normalizar(busqueda).split(/\s+/).filter(Boolean).every((p) => t.includes(p));
};
