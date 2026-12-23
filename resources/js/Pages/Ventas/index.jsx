// resources/js/Pages/Ventas/index.jsx
import React, { useState } from 'react';
import { Link } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import DataTable from 'react-data-table-component';
import { customStyles } from './styles/tableStyles'; // tu archivo de estilos
import { useVentas } from './hooks/useVentas';        // tu hook
import IconButton from '@/Components/ui/IconButton';
import { FileText, Search, X, Plus } from 'lucide-react';

// Componentes
import ViewModal from './components/ViewModal'; // para ver detalle de una venta
import { formatoFecha } from './utils/fecha';
import { formatoSoles } from './utils/venta';

const VentasIndex = () => {
  const { ventas, loading, error, loadVentas } = useVentas();

  // Filtro
  const [filterText, setFilterText] = useState('');
  const [selectedMonth, setSelectedMonth] = useState('');
  const [selectedYear, setSelectedYear] = useState('');
  const [resetPaginationToggle, setResetPaginationToggle] = useState(false);

  // Modal Ver
  const [isViewOpen, setIsViewOpen] = useState(false);
  const [ventaView, setVentaView] = useState(null);

  // Lógica de filtrado
  const filteredItems = ventas.filter(item => {
    const searchText = filterText.toLowerCase();
    const matchesText = 
      `${item.COD_DOCUMENTO}-${item.SERI_VENTA}-${item.NUME_VENTA}`.toLowerCase().includes(searchText) ||
      (item.RAZONSOCIALCLI || '').toLowerCase().includes(searchText) ||
      (item.NUMERODOCUMENTOCLI || '').toLowerCase().includes(searchText);

    if (!matchesText) return false;

    if (selectedMonth || selectedYear) {
      // Se compara el texto 'AAAA-MM-DD': con new Date() el día 1 caía en el mes anterior.
      const [anio, mes] = String(item.FEMI_VENTA ?? '').split('-').map(Number);
      if (selectedMonth && mes !== Number(selectedMonth)) return false;
      if (selectedYear && anio !== Number(selectedYear)) return false;
    }

    return true;
  });

  // Columnas
  const columns = [
    {
      name: 'Fecha',
      selector: row => row.FEMI_VENTA,
      sortable: true,
      width: '150px',
      cell: row => (
        <div className="tabular-nums">
          <div>{formatoFecha(row.FEMI_VENTA)}</div>
          <div className="text-xs text-slate-500">{row.HORAEMISION}</div>
        </div>
      ),
    },
    {
      name: 'Comprobante',
      selector: row => `${row.COD_DOCUMENTO}-${row.SERI_VENTA}-${row.NUME_VENTA}`,
      sortable: true,
      width: '200px',
    },
    {
      name: 'Cliente',
      selector: row => row.RAZONSOCIALCLI || 'Cliente no registrado',
      sortable: true,
      grow: 2,
    },
    {
      name: 'Total',
      selector: row => Number(row.TOTAL_VENTA) || 0,
      sortable: true,
      right: true,
      width: '120px',
      cell: row => <span className="tabular-nums">{formatoSoles(row.TOTAL_VENTA)}</span>
    },
    {
      name: 'Acciones',
      cell: row => (
        <IconButton
          icon={FileText}
          label="Ver Detalle"
          variant="primary"
          size="sm"
          onClick={() => {
            setVentaView(row);
            setIsViewOpen(true);
          }}
        />
      ),
      width: '120px',
      right: true,
    },
  ];

  // SubHeader (filtros)
  const filtros = (
    <div className="w-full px-2">
      <div className="flex flex-col gap-3 mb-4 md:flex-row md:items-center">
        <div className="w-full flex-1 relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 h-5 w-5" />
          <input
            type="text"
            className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg focus:border-marca-500 focus:outline-none focus:ring-2 focus:ring-marca-500/40"
            placeholder="Buscar por documento, cliente..."
            value={filterText}
            onChange={e => {
              setFilterText(e.target.value);
              setResetPaginationToggle(!resetPaginationToggle);
            }}
          />
          {filterText && (
            <button
              className="absolute right-3 top-1/2 transform -translate-y-1/2 text-slate-400 hover:text-slate-600"
              onClick={() => {
                setFilterText('');
                setResetPaginationToggle(!resetPaginationToggle);
              }}
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        <select
          className="px-4 py-2 border border-slate-300 rounded-lg focus:border-marca-500 focus:outline-none focus:ring-2 focus:ring-marca-500/40 min-w-[180px]"
          value={selectedMonth}
          onChange={e => {
            setSelectedMonth(e.target.value);
            setResetPaginationToggle(!resetPaginationToggle);
          }}
        >
          <option value="">Todos los meses</option>
          {[
            "Enero","Febrero","Marzo","Abril","Mayo","Junio",
            "Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"
          ].map((mes, index) => (
            <option key={index+1} value={index+1}>{mes}</option>
          ))}
        </select>

        <select
          className="px-4 py-2 border border-slate-300 rounded-lg focus:border-marca-500 focus:outline-none focus:ring-2 focus:ring-marca-500/40 min-w-[180px]"
          value={selectedYear}
          onChange={e => {
            setSelectedYear(e.target.value);
            setResetPaginationToggle(!resetPaginationToggle);
          }}
        >
          <option value="">Todos los años</option>
          {Array.from({ length: 5 }, (_, i) => {
            const year = new Date().getFullYear() - i;
            return <option key={year} value={year}>{year}</option>;
          })}
        </select>
      </div>
    </div>
  );

  return (
    <MainLayout>
      <div className="w-full">
        <div className="bg-white shadow-sm rounded-xl overflow-hidden">

          <div className="flex justify-between items-center p-6">
            <h1 className="text-3xl font-bold text-slate-800">Mis Ventas</h1>
            <Link
              href="/pos"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-marca-600 px-4 text-sm font-semibold text-white shadow-sm transition-[background-color,transform] duration-150 ease-out hover:bg-marca-700 focus:outline-none focus:ring-2 focus:ring-marca-500/40 active:scale-[0.98]"
            >
              <Plus size={18} />
              Nueva venta
            </Link>
          </div>

          {error && (
            <div className="mx-6 mb-4 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
              <span>{error}</span>
              <button type="button" className="font-semibold underline" onClick={loadVentas}>Reintentar</button>
            </div>
          )}

          <DataTable
            columns={columns}
            data={filteredItems}
            customStyles={customStyles}
            pagination
            paginationPerPage={25}
            paginationRowsPerPageOptions={[25, 50, 100]}
            paginationComponentOptions={{ rowsPerPageText: 'Filas por página:', rangeSeparatorText: 'de' }}
            paginationResetDefaultPage={resetPaginationToggle}
            progressPending={loading}
            progressComponent={<div className="text-center p-4">Cargando ventas...</div>}
            noDataComponent={<div className="text-center p-4">No se encontraron ventas.</div>}
            highlightOnHover
            pointerOnHover
            subHeader
            subHeaderComponent={filtros}
            persistTableHead
            responsive
          />
        </div>

        {/* Modal Ver Detalle */}
        <ViewModal
          isOpen={isViewOpen}
          onClose={() => setIsViewOpen(false)}
          venta={ventaView}
        />
      </div>
    </MainLayout>
  );
};

export default VentasIndex;
