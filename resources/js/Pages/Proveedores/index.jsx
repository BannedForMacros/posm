// Proveedores de la empresa activa: a quién se le compra y cómo contactarlo.
import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2, Truck } from 'lucide-react';
import { Acciones, AvisoError, Boton, BotonIcono, Buscador, ListaConTabla, Pagina, Vacio, confirmar, foco, toast } from '@/Components/kit';
import { cn } from '@/lib/utils';
import { pedir } from '@/Pages/Caja/utils/caja';
import { contienePalabras } from '@/Pages/Caja/utils/tabla';
import { DosLineas, Lista, SinDato, plural } from '@/Pages/Compras/components/Lista';
import { useLista } from '@/Pages/Compras/hooks/useCompras';
import ProveedorModal from './components/ProveedorModal';

const enlace = cn('rounded font-medium text-marca-700 hover:underline', foco);
const Contacto = ({ proveedor: p }) => (p.telefono || p.email ? (
  <div className="min-w-0">
    {p.telefono && <p><a href={`tel:${p.telefono}`} className={cn(enlace, 'tabular-nums')}>{p.telefono}</a></p>}
    {p.email && <p><a href={`mailto:${p.email}`} className={cn(enlace, 'break-all')}>{p.email}</a></p>}
  </div>
) : <SinDato>Sin contacto</SinDato>);

const ProveedoresIndex = () => {
  const { datos: proveedores, cargando, error, recargar } = useLista('/api/proveedores');
  const [busqueda, setBusqueda] = useState('');
  const [formulario, setFormulario] = useState({ abierto: false, proveedor: null });
  const cerrar = () => setFormulario((f) => ({ ...f, abierto: false }));
  const crear = () => setFormulario({ abierto: true, proveedor: null });

  const filtrados = useMemo(() => proveedores.filter((p) => contienePalabras([p.ruc, p.razon_social, p.direccion, p.telefono, p.email].join(' '), busqueda)), [proveedores, busqueda]);

  const eliminar = async (p) => {
    if (!(await confirmar({ titulo: `¿Eliminar a ${p.razon_social}?`, texto: 'Ya no podrás elegirlo al registrar una compra. Las compras que le hiciste se conservan.', confirmar: 'Eliminar proveedor' }))) return;
    const r = await pedir(`/api/proveedores/${p.id}`, { metodo: 'DELETE' });
    if (!r.ok) { toast(r.mensaje, 'error'); return; }
    toast('Proveedor eliminado');
    recargar();
  };

  const acciones = (p) => (
    <Acciones>
      <BotonIcono icono={Pencil} etiqueta={`Editar ${p.razon_social}`} onClick={() => setFormulario({ abierto: true, proveedor: p })} />
      <BotonIcono icono={Trash2} tono="peligro" etiqueta={`Eliminar ${p.razon_social}`} onClick={() => eliminar(p)} />
    </Acciones>
  );
  const columnas = [
    { name: 'Proveedor', selector: (p) => p.razon_social, sortable: true, grow: 2.2, cell: (p) => <DosLineas titulo={p.razon_social} detalle={`RUC ${p.ruc}`} /> },
    { name: 'Contacto', selector: (p) => p.telefono || p.email || '', sortable: true, grow: 1.6, cell: (p) => <Contacto proveedor={p} /> },
    { name: 'Dirección', selector: (p) => p.direccion ?? '', sortable: true, grow: 2, cell: (p) => (p.direccion ? <span className="break-words">{p.direccion}</span> : <SinDato>Sin dirección</SinDato>) },
    { name: '', width: '116px', right: true, cell: acciones },
  ];

  return (
    <Pagina titulo="Proveedores" descripcion="A quién le compras. Aparecen al registrar una compra."
      acciones={<Boton variante="primario" icono={Plus} onClick={crear}>Registrar proveedor</Boton>}>
      <AvisoError onReintentar={recargar}>{error}</AvisoError>
      <ListaConTabla filtros={<Buscador valor={busqueda} onCambio={setBusqueda} placeholder="Nombre, RUC, dirección o contacto" />} resumen={!cargando && filtrados.length > 0 && plural(filtrados.length, 'proveedor', 'proveedores')}>
        <Lista columnas={columnas} datos={filtrados} cargando={cargando} buscando={Boolean(busqueda.trim())}
          vacio={<Vacio icono={Truck} titulo="Aún no tienes proveedores" detalle="Registra a quién le compras para poder anotar sus facturas."><Boton variante="primario" icono={Plus} onClick={crear}>Registrar el primero</Boton></Vacio>}
          tarjeta={(p) => (
            <>
              <div className="flex items-start justify-between gap-2"><DosLineas titulo={p.razon_social} detalle={`RUC ${p.ruc}`} /><div className="-mt-2 shrink-0">{acciones(p)}</div></div>
              {p.direccion && <p className="mt-1 break-words text-sm text-slate-600">{p.direccion}</p>}
              {(p.telefono || p.email) && <div className="mt-1.5 text-sm"><Contacto proveedor={p} /></div>}
            </>
          )} />
      </ListaConTabla>
      <ProveedorModal abierto={formulario.abierto} proveedor={formulario.proveedor} onCerrar={cerrar} onGuardado={() => { cerrar(); recargar(); }} />
    </Pagina>
  );
};

export default ProveedoresIndex;
