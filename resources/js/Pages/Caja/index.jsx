// Caja: turno actual (arqueo en vivo), apertura, cierre e historial de turnos.
import React, { useEffect, useState } from 'react';
import { Link } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import DataTable from 'react-data-table-component';
import Modal from '@/Components/ui/Modal';
import { Banknote, Clock, LockKeyhole, Receipt, RefreshCw, ShoppingCart, Wallet } from 'lucide-react';
import { customStyles } from '@/Pages/ArticuloManage/styles/tableStyles';
import { toast } from '@/Pages/ArticuloManage/hooks/useArticulos';
import { formatoSoles } from '@/Pages/Ventas/utils/venta';
import AperturaCaja from './components/AperturaCaja';
import CierreModal from './components/CierreModal';

const fechaHora = (iso) => (iso
  ? new Date(iso).toLocaleString('es-PE', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' })
  : '—');

const Kpi = ({ icono: Icono, titulo, valor, detalle }) => (
  <div className="rounded-xl border border-gray-200 bg-white p-4 transition-shadow duration-200 hover:shadow-sm">
    <div className="flex items-center gap-2 text-sm text-gray-500"><Icono className="h-4 w-4" /> {titulo}</div>
    <div className="mt-1 text-2xl font-bold tabular-nums text-gray-900">{valor}</div>
    {detalle && <div className="text-xs text-gray-500">{detalle}</div>}
  </div>
);

const Diferencia = ({ valor }) => {
  if (valor === null || valor === undefined) return <span className="text-gray-400">—</span>;
  const n = Number(valor);
  const color = n === 0 ? 'text-green-700' : n < 0 ? 'text-red-600' : 'text-amber-600';
  return <span className={`font-semibold tabular-nums ${color}`}>{n === 0 ? 'Cuadrado' : `${n < 0 ? '−' : '+'}${formatoSoles(Math.abs(n))}`}</span>;
};

const TablaFormas = ({ resumen }) => (
  <table className="w-full text-sm">
    <thead>
      <tr className="border-b text-left text-xs uppercase tracking-wide text-gray-500">
        <th className="py-2 font-medium">Forma de pago</th>
        <th className="py-2 text-right font-medium">Operaciones</th>
        <th className="py-2 text-right font-medium">Monto</th>
      </tr>
    </thead>
    <tbody className="divide-y divide-gray-100">
      {(resumen?.formas ?? []).map((f) => (
        <tr key={f.id} className={f.monto > 0 ? '' : 'text-gray-400'}>
          <td className="py-2">{f.descripcion}</td>
          <td className="py-2 text-right tabular-nums">{f.operaciones}</td>
          <td className="py-2 text-right font-medium tabular-nums">{formatoSoles(f.monto)}</td>
        </tr>
      ))}
    </tbody>
    <tfoot>
      <tr className="border-t font-semibold text-gray-900">
        <td className="py-2">Total vendido</td>
        <td className="py-2 text-right tabular-nums">{resumen?.ventas ?? 0} venta(s)</td>
        <td className="py-2 text-right tabular-nums">{formatoSoles(resumen?.total)}</td>
      </tr>
    </tfoot>
  </table>
);

const CajaIndex = () => {
  const [turno, setTurno] = useState(null);
  const [denominaciones, setDenominaciones] = useState([]);
  const [historial, setHistorial] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [cerrando, setCerrando] = useState(false);
  const [detalle, setDetalle] = useState(null);

  const cargar = async () => {
    setError('');
    try {
      const [a, h] = await Promise.all([
        fetch('/api/caja/turno-actual', { headers: { Accept: 'application/json' } }),
        fetch('/api/caja/turnos', { headers: { Accept: 'application/json' } }),
      ]);
      if (!a.ok || !h.ok) throw new Error();
      const actual = await a.json();
      setTurno(actual.turno);
      setDenominaciones(actual.denominaciones ?? []);
      setHistorial(await h.json());
    } catch {
      setError('No se pudo cargar la caja.');
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargar();
  }, []);

  const columnas = [
    { name: 'Turno', selector: (r) => r.id, sortable: true, width: '90px', cell: (r) => <span className="font-mono">#{r.id}</span> },
    { name: 'Cajero', selector: (r) => r.cajero ?? '', sortable: true, grow: 1.5 },
    { name: 'Apertura', selector: (r) => r.abierto_en, sortable: true, width: '140px', cell: (r) => <span className="tabular-nums">{fechaHora(r.abierto_en)}</span> },
    {
      name: 'Cierre',
      selector: (r) => r.cerrado_en ?? '',
      sortable: true,
      width: '140px',
      cell: (r) => (r.estado === 'abierto'
        ? <span className="inline-flex items-center gap-1.5 text-sm text-green-700"><span className="h-2 w-2 animate-pulse rounded-full bg-green-500" />Abierto</span>
        : <span className="tabular-nums">{fechaHora(r.cerrado_en)}</span>),
    },
    { name: 'Ventas', selector: (r) => r.resumen?.total ?? 0, sortable: true, right: true, width: '120px', cell: (r) => <span className="tabular-nums">{formatoSoles(r.resumen?.total)}</span> },
    { name: 'Esperado', selector: (r) => r.efectivo_esperado ?? 0, right: true, width: '120px', cell: (r) => <span className="tabular-nums">{formatoSoles(r.efectivo_esperado)}</span> },
    { name: 'Contado', selector: (r) => r.efectivo_contado ?? 0, right: true, width: '120px', cell: (r) => (r.efectivo_contado === null ? <span className="text-gray-400">—</span> : <span className="tabular-nums">{formatoSoles(r.efectivo_contado)}</span>) },
    { name: 'Diferencia', selector: (r) => r.diferencia ?? 0, sortable: true, right: true, width: '130px', cell: (r) => <Diferencia valor={r.diferencia} /> },
  ];

  return (
    <MainLayout>
      <div className="w-full space-y-6">
        <div className="rounded-xl bg-white p-6 shadow-sm">
          <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-800">Caja</h1>
              <p className="text-sm text-gray-500">Apertura, arqueo y cierre de tu turno</p>
            </div>
            {turno && (
              <div className="flex gap-2">
                <button type="button" onClick={cargar}
                  className="inline-flex h-10 items-center gap-2 rounded-lg border border-gray-300 px-3 text-sm font-medium text-gray-700 transition-colors duration-150 hover:bg-gray-50">
                  <RefreshCw className="h-4 w-4" /> Actualizar
                </button>
                <Link href="/ventas"
                  className="inline-flex h-10 items-center gap-2 rounded-lg border border-gray-300 px-3 text-sm font-medium text-gray-700 transition-colors duration-150 hover:bg-gray-50">
                  <ShoppingCart className="h-4 w-4" /> Ir a ventas
                </Link>
                <button type="button" onClick={() => setCerrando(true)}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-gray-900 px-4 text-sm font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-gray-800 active:scale-[0.98]">
                  <LockKeyhole className="h-4 w-4" /> Cerrar turno
                </button>
              </div>
            )}
          </div>

          {error && (
            <div className="mb-4 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <span>{error}</span>
              <button type="button" className="font-semibold underline" onClick={cargar}>Reintentar</button>
            </div>
          )}

          {cargando ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-24 animate-pulse rounded-xl bg-gray-100" />)}
            </div>
          ) : !turno ? (
            <AperturaCaja onAbierto={(t) => { toast('Turno abierto'); setTurno(t); cargar(); }} />
          ) : (
            <div className="space-y-5">
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <Clock className="h-4 w-4" />
                Turno <span className="font-mono font-semibold">#{turno.id}</span> abierto el {fechaHora(turno.abierto_en)}
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Kpi icono={Receipt} titulo="Ventas del turno" valor={turno.resumen.ventas} />
                <Kpi icono={ShoppingCart} titulo="Total vendido" valor={formatoSoles(turno.resumen.total)} />
                <Kpi icono={Wallet} titulo="Apertura" valor={formatoSoles(turno.monto_apertura)} />
                <Kpi icono={Banknote} titulo="Efectivo esperado" valor={formatoSoles(turno.resumen.efectivo_esperado)}
                  detalle={`Apertura + ${formatoSoles(turno.resumen.efectivo_ventas)} en efectivo`} />
              </div>
              <div className="rounded-xl border border-gray-200 p-4">
                <p className="mb-2 text-sm font-semibold text-gray-800">Arqueo por forma de pago</p>
                <TablaFormas resumen={turno.resumen} />
              </div>
            </div>
          )}
        </div>

        <div className="rounded-xl bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold text-gray-800">Historial de turnos</h2>
          <DataTable
            columns={columnas}
            data={historial}
            customStyles={customStyles}
            progressPending={cargando}
            noDataComponent={<div className="py-10 text-gray-500">Aún no hay turnos.</div>}
            pagination
            paginationPerPage={15}
            highlightOnHover
            pointerOnHover
            onRowClicked={(r) => setDetalle(r)}
          />
        </div>
      </div>

      <CierreModal
        isOpen={cerrando}
        turno={turno}
        denominaciones={denominaciones}
        onClose={() => setCerrando(false)}
        onCerrado={(t) => {
          setCerrando(false);
          setTurno(null);
          setDetalle(t);
          cargar();
        }}
      />

      <Modal isOpen={Boolean(detalle)} onClose={() => setDetalle(null)} title={detalle ? `Turno #${detalle.id} · ${detalle.cajero ?? ''}` : ''}>
        {detalle && (
          <div className="space-y-4 p-1 text-sm">
            <div className="grid grid-cols-2 gap-3">
              <div><p className="text-gray-500">Apertura</p><p className="tabular-nums">{fechaHora(detalle.abierto_en)} · {formatoSoles(detalle.monto_apertura)}</p></div>
              <div><p className="text-gray-500">Cierre</p><p className="tabular-nums">{detalle.estado === 'abierto' ? 'Abierto' : fechaHora(detalle.cerrado_en)}</p></div>
              <div><p className="text-gray-500">Efectivo esperado</p><p className="tabular-nums">{formatoSoles(detalle.efectivo_esperado)}</p></div>
              <div><p className="text-gray-500">Contado</p><p className="tabular-nums">{detalle.efectivo_contado === null ? '—' : formatoSoles(detalle.efectivo_contado)}</p></div>
              <div className="col-span-2"><p className="text-gray-500">Diferencia</p><Diferencia valor={detalle.diferencia} /></div>
            </div>
            <TablaFormas resumen={detalle.resumen} />
            {detalle.observacion && (
              <div className="rounded-lg bg-gray-50 px-3 py-2"><p className="text-gray-500">Observación</p><p>{detalle.observacion}</p></div>
            )}
          </div>
        )}
      </Modal>
    </MainLayout>
  );
};

export default CajaIndex;
