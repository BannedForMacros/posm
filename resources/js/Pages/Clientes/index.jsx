// Clientes de la empresa activa. Lo primero es quién debe y cuánto.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, usePage } from '@inertiajs/react';
import { HandCoins, Pencil, Plus, Trash2, Users } from 'lucide-react';
import { Acciones, AvisoError, Boton, BotonIcono, Buscador, Cifras, ListaConTabla, Pagina, Pestanas, Selector, Vacio, confirmar, foco, toast } from '@/Components/kit';
import { cn } from '@/lib/utils';
import { pedir, redondear } from '@/Pages/Caja/utils/caja';
import { contienePalabras } from '@/Pages/Caja/utils/tabla';
import { DosLineas, Lista, SinDato, fechaCorta, plural } from '@/Pages/Compras/components/Lista';
import { formatoSoles } from '@/Pages/Ventas/utils/venta';
import ClienteModal from './components/ClienteModal';

const pasado = (c) => c.deuda > (c.limite_credito ?? 0);

/** Lo que debe y cuánto de su límite lleva usado. */
const Credito = ({ cliente: c, derecha = false }) => {
  const limite = c.limite_credito > 0 ? c.limite_credito : 0;
  if (!(c.deuda > 0)) return limite ? <span className="text-sm tabular-nums text-slate-600">Puede deber hasta {formatoSoles(limite)}</span> : <SinDato>Sin crédito</SinDato>;
  const alerta = pasado(c);
  return (
    <div className={cn('w-full max-w-[190px] tabular-nums', derecha && 'text-right')}>
      <Link href="/cuentas-cobrar" className={cn('rounded text-base font-bold hover:underline', foco, alerta ? 'text-red-700' : 'text-slate-950')} aria-label={`Debe ${formatoSoles(c.deuda)}. Ver en Cuentas por cobrar`}>{formatoSoles(c.deuda)}</Link>
      {limite > 0 && <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-slate-200" aria-hidden="true"><span className={cn('block h-full rounded-full', alerta ? 'bg-red-600' : 'bg-marca-600')} style={{ width: `${Math.min(100, (c.deuda / limite) * 100)}%` }} /></span>}
      <span className={cn('mt-0.5 block text-sm', alerta ? 'font-medium text-red-700' : 'text-slate-600')}>{!limite ? 'No tiene crédito' : alerta ? `Pasó su límite de ${formatoSoles(limite)}` : `de ${formatoSoles(limite)}`}</span>
    </div>
  );
};

const ClientesIndex = () => {
  const administra = ['admin', 'superadmin'].includes(usePage().props.empresaActual?.rol);
  const [clientes, setClientes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [vista, setVista] = useState('todos');
  const [documento, setDocumento] = useState('');
  const [formulario, setFormulario] = useState({ abierto: false, cliente: null });
  const cerrar = () => setFormulario((f) => ({ ...f, abierto: false }));
  const crear = () => setFormulario({ abierto: true, cliente: null });

  const cargar = useCallback(async () => {
    const r = await pedir('/api/clientes');
    setError(r.ok ? '' : r.mensaje);
    // Primero quien debe más; el resto, por nombre como llega.
    if (r.ok) setClientes([...r.data].sort((a, b) => b.deuda - a.deuda));
    setCargando(false);
  }, []);
  useEffect(() => { cargar(); }, [cargar]);

  const deudores = useMemo(() => clientes.filter((c) => c.deuda > 0), [clientes]);
  const pasados = deudores.filter(pasado).length;
  const filtrados = useMemo(() => (vista === 'deben' ? deudores : clientes).filter((c) => (!documento || c.tipo_documento === documento)
    && contienePalabras([c.numero_documento, c.razon_social, c.correo, c.telefono].join(' '), busqueda)), [clientes, deudores, vista, documento, busqueda]);

  const eliminar = async (c) => {
    if (!(await confirmar({ titulo: `¿Eliminar a ${c.razon_social}?`, texto: 'Esta acción no se puede deshacer.', confirmar: 'Eliminar cliente' }))) return;
    const r = await pedir(`/api/clientes/${c.id}`, { metodo: 'DELETE' });
    if (!r.ok) { toast(r.mensaje, 'error'); return; }
    toast(r.data.message);
    cargar();
  };

  const acciones = (c) => (
    <Acciones>
      <BotonIcono icono={Pencil} etiqueta={`Editar ${c.razon_social}`} onClick={() => setFormulario({ abierto: true, cliente: c })} />
      <BotonIcono icono={Trash2} tono="peligro" etiqueta={`Eliminar ${c.razon_social}`} onClick={() => eliminar(c)} />
    </Acciones>
  );
  const identidad = (c) => <DosLineas titulo={c.razon_social} detalle={<span className="tabular-nums">{c.tipo_documento} {c.numero_documento}</span>} />;
  const columnas = [
    { name: 'Cliente', selector: (c) => c.razon_social, sortable: true, grow: 2.4, cell: identidad },
    { name: 'Debe', selector: (c) => c.deuda, sortable: true, grow: 1.6, cell: (c) => <Credito cliente={c} /> },
    { name: 'Contacto', selector: (c) => c.telefono || c.correo || '', sortable: true, grow: 1.6, cell: (c) => (c.telefono || c.correo ? <div className="min-w-0"><p className="tabular-nums">{c.telefono}</p>{c.correo && <p className="break-all text-sm text-slate-600">{c.correo}</p>}</div> : <SinDato>Sin contacto</SinDato>) },
    {
      name: 'Compras', selector: (c) => c.compras, sortable: true, right: true, width: '170px',
      cell: (c) => <div className="text-right tabular-nums"><p>{c.compras || <SinDato>Ninguna</SinDato>}</p>{c.ultima_compra && <p className="whitespace-nowrap text-sm text-slate-600">Última {fechaCorta(c.ultima_compra)}</p>}</div>,
    },
    { name: '', width: '116px', right: true, cell: acciones },
  ];

  return (
    <Pagina titulo="Clientes" descripcion="A quién le vendes, cuánto te debe y hasta cuánto puede deber."
      acciones={(
        <>
          <Boton href="/cuentas-cobrar" icono={HandCoins} className="hidden sm:inline-flex">Cuentas por cobrar</Boton>
          <Boton variante="primario" icono={Plus} onClick={crear}>Registrar cliente</Boton>
        </>
      )}>
      <AvisoError onReintentar={cargar}>{error}</AvisoError>

      {clientes.length > 0 && (
        <Cifras cifras={[
          { nombre: 'Te deben', valor: formatoSoles(redondear(deudores.reduce((a, c) => a + c.deuda, 0))), nota: deudores.length ? plural(deudores.length, 'cliente', 'clientes') : 'Nadie te debe' },
          { nombre: 'Pasaron su límite', valor: pasados, tono: pasados ? 'alerta' : undefined, nota: pasados ? 'Revisa si les sigues fiando' : 'Todos dentro de su crédito' },
          { nombre: 'Con crédito', valor: clientes.filter((c) => c.limite_credito > 0).length, nota: `de ${plural(clientes.length, 'cliente', 'clientes')}` },
        ]} />
      )}

      <ListaConTabla
        filtros={(
          <>
            <Pestanas valor={vista} onCambio={setVista} etiqueta="Qué clientes ver" opciones={[{ valor: 'todos', nombre: 'Todos', cuenta: clientes.length }, { valor: 'deben', nombre: 'Deben', cuenta: deudores.length }]} />
            <Buscador valor={busqueda} onCambio={setBusqueda} placeholder="Nombre, documento o teléfono" className="order-first sm:order-none" />
            <Selector valor={documento} onCambio={setDocumento} aria-label="Filtrar por documento" className="flex-1 sm:flex-none">
              <option value="">DNI y RUC</option>
              <option value="DNI">Con DNI</option>
              <option value="RUC">Con RUC</option>
            </Selector>
          </>
        )}
        resumen={!cargando && filtrados.length > 0 && plural(filtrados.length, 'cliente', 'clientes')}>
        <Lista columnas={columnas} datos={filtrados} cargando={cargando} buscando={Boolean(busqueda.trim() || documento)}
          vacio={vista === 'deben'
            ? <Vacio icono={HandCoins} titulo="Nadie te debe" detalle="Cuando vendas al crédito, aquí verás a quién y cuánto." />
            : <Vacio icono={Users} titulo="Aún no hay clientes" detalle="Se registran solos al vender con DNI o RUC, o puedes agregarlos aquí."><Boton variante="primario" icono={Plus} onClick={crear}>Registrar el primero</Boton></Vacio>}
          tarjeta={(c) => (
            <>
              <div className="flex items-start justify-between gap-2">{identidad(c)}<div className="-mt-2 shrink-0">{acciones(c)}</div></div>
              <div className="mt-2 flex items-end justify-between gap-4">
                {c.deuda > 0 || c.limite_credito > 0 ? <Credito cliente={c} /> : <span className="text-sm text-slate-600">Sin crédito</span>}
                <p className="shrink-0 text-right text-sm tabular-nums text-slate-600">{c.telefono && <a href={`tel:${c.telefono}`} className="block font-medium text-marca-700">{c.telefono}</a>}{c.compras ? plural(c.compras, 'compra', 'compras') : 'Sin compras'}</p>
              </div>
            </>
          )} />
      </ListaConTabla>

      <ClienteModal isOpen={formulario.abierto} cliente={formulario.cliente} puedeFiar={administra} onClose={cerrar}
        onGuardado={(_, mensaje) => { cerrar(); toast(mensaje || 'Cliente guardado'); cargar(); }} />
    </Pagina>
  );
};

export default ClientesIndex;
