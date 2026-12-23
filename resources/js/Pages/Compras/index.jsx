// Compras a proveedores. Cada una suma al stock del almacén elegido.
import React, { useMemo, useState } from 'react';
import { Eye, Pencil, Plus, ReceiptText, Trash2 } from 'lucide-react';
import { Acciones, AvisoError, Boton, BotonIcono, Buscador, Cifras, ListaConTabla, Pagina, Selector, Vacio } from '@/Components/kit';
import { redondear } from '@/Pages/Caja/utils/caja';
import { contienePalabras } from '@/Pages/Caja/utils/tabla';
import { formatoSoles } from '@/Pages/Ventas/utils/venta';
import CompraDetalle from './components/CompraDetalle';
import CompraForm from './components/CompraForm';
import { DosLineas, Lista, fechaCorta, plural } from './components/Lista';
import { useCompras } from './hooks/useCompras';
import { NOTA_CREDITO, comprobante, resumenMeses } from './utils';

const notaMes = (m) => `${m.cuantas ? plural(m.cuantas, 'compra', 'compras') : 'Sin compras'}${m.notas ? `, sin contar ${plural(m.notas, 'nota de crédito', 'notas de crédito')}` : ''}`;

export default function ComprasIndex() {
  const { compras, cargando, error, recargar, eliminar } = useCompras();
  const [busqueda, setBusqueda] = useState('');
  const [tipo, setTipo] = useState('');
  const [mes, setMes] = useState('');
  const [formulario, setFormulario] = useState({ abierto: false, compra: null });
  const [vista, setVista] = useState({ abierto: false, compra: null });

  const tipos = useMemo(() => [...new Set(compras.map((c) => c.tipo_documento_descripcion).filter(Boolean))].sort(), [compras]);
  const [este, anterior] = useMemo(() => resumenMeses(compras), [compras]);
  const ultima = useMemo(() => compras.reduce((a, c) => (!a || String(c.fecha) > String(a.fecha) ? c : a), null), [compras]);

  const filtradas = useMemo(() => compras.filter((c) => (!tipo || c.tipo_documento_descripcion === tipo) && (!mes || String(c.fecha).startsWith(mes))
    && contienePalabras([fechaCorta(c.fecha), c.nombre_proveedor, c.ruc_proveedor, comprobante(c), c.num_serie, c.num_documento, c.valor_compra, c.almacen_nombre].join(' '), busqueda)), [compras, tipo, mes, busqueda]);

  const crear = () => setFormulario({ abierto: true, compra: null });
  const editar = (compra) => { setVista((v) => ({ ...v, abierto: false })); setFormulario({ abierto: true, compra }); };
  const ver = (compra) => setVista({ abierto: true, compra });
  // Con notas de crédito en la lista, sumar los totales no diría lo que se compró.
  const conNotas = filtradas.some((c) => Number(c.tipo_documento) === NOTA_CREDITO);
  const filtrando = Boolean(busqueda.trim() || tipo || mes);

  const acciones = (c) => (
    <Acciones>
      <BotonIcono icono={Eye} etiqueta={`Ver ${comprobante(c)}`} onClick={() => ver(c)} />
      <BotonIcono icono={Pencil} etiqueta={`Editar ${comprobante(c)}`} onClick={() => editar(c)} />
      <BotonIcono icono={Trash2} tono="peligro" etiqueta={`Eliminar ${comprobante(c)}`} onClick={() => eliminar(c)} />
    </Acciones>
  );
  const columnas = [
    { name: 'Fecha', selector: (c) => c.fecha, sortable: true, width: '130px', cell: (c) => <span className="tabular-nums">{fechaCorta(c.fecha)}</span> },
    { name: 'Proveedor', selector: (c) => c.nombre_proveedor, sortable: true, grow: 2.4, cell: (c) => <DosLineas titulo={c.nombre_proveedor} detalle={`RUC ${c.ruc_proveedor}`} /> },
    { name: 'Comprobante', selector: comprobante, sortable: true, grow: 1.4, cell: (c) => <DosLineas titulo={comprobante(c)} detalle={c.tipo_documento_descripcion} /> },
    { name: 'Ingresó a', selector: (c) => c.almacen_nombre ?? '', sortable: true, grow: 1.3, cell: (c) => (c.almacen_nombre ? <div className="min-w-0"><p className="break-words">{c.almacen_nombre}</p>{c.sucursal_nombre && <p className="break-words text-sm text-slate-600">{c.sucursal_nombre}</p>}</div> : <span className="text-slate-600">Sin almacén</span>) },
    { name: 'Total', selector: (c) => Number(c.valor_compra), sortable: true, right: true, width: '150px', cell: (c) => <span className="whitespace-nowrap font-semibold tabular-nums text-slate-950">{formatoSoles(c.valor_compra)}</span> },
    { name: '', width: '156px', right: true, cell: acciones },
  ];

  return (
    <Pagina titulo="Compras" descripcion="Los comprobantes de tus proveedores. Cada compra suma al stock del almacén que elijas."
      acciones={<Boton variante="primario" icono={Plus} onClick={crear}>Registrar compra</Boton>}>
      <AvisoError onReintentar={recargar}>{error}</AvisoError>

      {ultima && (
        <Cifras cifras={[
          { nombre: `Comprado en ${este.nombre}`, valor: formatoSoles(este.total), nota: notaMes(este) },
          { nombre: `En ${anterior.nombre}`, valor: formatoSoles(anterior.total), nota: notaMes(anterior) },
          { nombre: 'Última compra', valor: fechaCorta(ultima.fecha), nota: `${ultima.nombre_proveedor}, ${formatoSoles(ultima.valor_compra)}` },
        ]} />
      )}

      <ListaConTabla
        filtros={(
          <>
            <Buscador valor={busqueda} onCambio={setBusqueda} placeholder="Proveedor, RUC, serie o fecha" />
            <Selector valor={mes} onCambio={setMes} aria-label="Filtrar por mes" className="flex-1 sm:flex-none">
              <option value="">Todas las fechas</option>
              {[este, anterior].map((m) => <option key={m.clave} value={m.clave}>{m.nombre[0].toUpperCase() + m.nombre.slice(1)}</option>)}
            </Selector>
            {tipos.length > 1 && (
              <Selector valor={tipo} onCambio={setTipo} aria-label="Filtrar por tipo de comprobante" className="flex-1 sm:flex-none">
                <option value="">Todos los tipos</option>
                {tipos.map((t) => <option key={t} value={t}>{t}</option>)}
              </Selector>
            )}
          </>
        )}
        resumen={!cargando && filtradas.length > 0 && <>{plural(filtradas.length, 'compra', 'compras')}{filtrando && !conNotas && <>, <strong className="font-semibold text-slate-950">{formatoSoles(redondear(filtradas.reduce((a, c) => a + Number(c.valor_compra || 0), 0)))}</strong></>}</>}>
        <Lista columnas={columnas} datos={filtradas} cargando={cargando} buscando={filtrando} onRowClicked={ver} pointerOnHover
          vacio={<Vacio icono={ReceiptText} titulo="Aún no registras compras" detalle="Anota la factura o boleta de tu proveedor: guarda lo que te costó y suma el stock."><Boton variante="primario" icono={Plus} onClick={crear}>Registrar la primera</Boton></Vacio>}
          tarjeta={(c) => (
            <>
              <div className="flex items-start justify-between gap-3">
                <DosLineas titulo={c.nombre_proveedor} detalle={`${comprobante(c)}, ${c.tipo_documento_descripcion ?? 'comprobante'}`} />
                <p className="shrink-0 text-right"><span className="block whitespace-nowrap font-semibold tabular-nums text-slate-950">{formatoSoles(c.valor_compra)}</span><span className="text-sm tabular-nums text-slate-600">{fechaCorta(c.fecha)}</span></p>
              </div>
              <div className="mt-1 flex items-center justify-between gap-3"><p className="min-w-0 break-words text-sm text-slate-600">{c.almacen_nombre ? `Ingresó a ${c.almacen_nombre}` : 'Sin almacén'}</p><div className="shrink-0">{acciones(c)}</div></div>
            </>
          )} />
      </ListaConTabla>

      <CompraForm abierto={formulario.abierto} compra={formulario.compra} onCerrar={() => setFormulario((f) => ({ ...f, abierto: false }))}
        onGuardada={() => { setFormulario((f) => ({ ...f, abierto: false })); recargar(); }} />
      <CompraDetalle abierto={vista.abierto} compra={vista.compra} onCerrar={() => setVista((v) => ({ ...v, abierto: false }))} onEditar={() => editar(vista.compra)} />
    </Pagina>
  );
}
