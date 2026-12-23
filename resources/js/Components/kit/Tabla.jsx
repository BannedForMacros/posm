// Tabla única del sistema (react-data-table-component con un solo tema y textos en español).
import React from 'react';
import DataTable from 'react-data-table-component';
import { StyleSheetManager } from 'styled-components';
import { SearchX } from 'lucide-react';
import { Esqueleto, Vacio } from './base';

const BORDE = '#e2e8f0';

/** Tema. Úsalo solo desde <Tabla>; se exporta para tablas que aún montan DataTable a mano. */
export const estilosTabla = {
  table: { style: { backgroundColor: 'transparent' } },
  tableWrapper: { style: { display: 'block' } },
  headRow: { style: { backgroundColor: '#f6f8fb', minHeight: '44px', borderTop: `1px solid ${BORDE}`, borderBottom: `1px solid ${BORDE}`, borderTopWidth: '1px' } },
  headCells: { style: { fontSize: '14px', fontWeight: 600, color: '#475569', paddingLeft: '16px', paddingRight: '16px', '&:first-of-type': { paddingLeft: '20px' }, '&:last-of-type': { paddingRight: '20px' } } },
  rows: {
    style: { fontSize: '15px', color: '#1e293b', minHeight: '56px', backgroundColor: 'transparent', '&:not(:last-of-type)': { borderBottomStyle: 'solid', borderBottomWidth: '1px', borderBottomColor: '#edf1f6' } },
    highlightOnHoverStyle: { backgroundColor: '#f3f7fd', color: '#0f172a', borderBottomColor: '#edf1f6', outline: 'none', transitionDuration: '120ms', transitionProperty: 'background-color' },
  },
  cells: { style: { paddingLeft: '16px', paddingRight: '16px', paddingTop: '8px', paddingBottom: '8px', '&:first-of-type': { paddingLeft: '20px' }, '&:last-of-type': { paddingRight: '20px' } } },
  pagination: { style: { fontSize: '14px', color: '#475569', minHeight: '56px', borderTop: `1px solid ${BORDE}`, backgroundColor: 'transparent', paddingLeft: '8px', paddingRight: '8px' }, pageButtonsStyle: { borderRadius: '10px', height: '36px', width: '36px', padding: '6px', fill: '#475569', '&:disabled': { fill: '#cbd5e1' }, '&:hover:not(:disabled)': { backgroundColor: '#eef4fc' }, '&:focus': { outline: 'none', backgroundColor: '#dae7f8' } } },
  noData: { style: { backgroundColor: 'transparent' } },
  progress: { style: { backgroundColor: 'transparent' } },
};

export const textosPaginacion = { rowsPerPageText: 'Filas por página', rangeSeparatorText: 'de', noRowsPerPage: false, selectAllRowsItem: false };

// Props de columna que la librería deja pasar al HTML y ensucian la consola.
const INTERNAS = new Set(['right', 'center', 'button', 'compact', 'grow', 'wrap', 'minWidth', 'maxWidth', 'allowOverflow', 'hide', 'omit', 'sortActive', 'fixedHeader']);
const pasaAlHtml = (prop, destino) => typeof destino !== 'string' || !INTERNAS.has(prop);

/**
 * `columnas` y demás props son los de react-data-table-component.
 * `buscando`: hay un filtro activo, así el vacío dice "sin coincidencias" en vez de "aún no hay".
 * Va dentro de <Tarjeta sinRelleno> o <ListaConTabla>.
 */
const Tabla = ({ columnas, datos, cargando = false, vacio, buscando = false, porPagina = 25, pagination, ...props }) => (
  <StyleSheetManager shouldForwardProp={pasaAlHtml}>
    <DataTable
      columns={columnas}
      data={datos}
      customStyles={estilosTabla}
      progressPending={cargando}
      progressComponent={(
        <div className="w-full space-y-3 border-t border-slate-200 p-5" role="status" aria-label="Cargando">
          {Array.from({ length: 6 }).map((_, i) => <Esqueleto key={i} className="h-9" />)}
        </div>
      )}
      noDataComponent={buscando
        ? <Vacio icono={SearchX} titulo="Sin coincidencias" detalle="Prueba con otra palabra o quita los filtros." />
        : vacio ?? <Vacio icono={SearchX} titulo="Aún no hay registros" />}
      pagination={pagination ?? datos.length > porPagina}
      paginationPerPage={porPagina}
      paginationRowsPerPageOptions={[...new Set([porPagina, 25, 50, 100])].sort((a, b) => a - b)}
      paginationComponentOptions={textosPaginacion}
      highlightOnHover
      responsive
      {...props}
    />
  </StyleSheetManager>
);
export default Tabla;
