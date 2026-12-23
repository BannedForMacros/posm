// Almacenes de la empresa activa: dónde se guarda y se cuenta el stock.
import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2, Warehouse } from 'lucide-react';
import { Acciones, AvisoError, Boton, BotonIcono, Buscador, ListaConTabla, Pagina, Vacio, confirmar, toast } from '@/Components/kit';
import { pedir } from '@/Pages/Caja/utils/caja';
import { contienePalabras } from '@/Pages/Caja/utils/tabla';
import { DosLineas, Lista, fechaCorta, plural } from '@/Pages/Compras/components/Lista';
import { useLista } from '@/Pages/Compras/hooks/useCompras';
import AlmacenModal from './components/AlmacenModal';

const AlmacenesIndex = () => {
  const { datos: almacenes, cargando, error, recargar } = useLista('/api/almacenes');
  const [busqueda, setBusqueda] = useState('');
  const [formulario, setFormulario] = useState({ abierto: false, almacen: null });
  const cerrar = () => setFormulario((f) => ({ ...f, abierto: false }));
  const crear = () => setFormulario({ abierto: true, almacen: null });

  const filtrados = useMemo(() => almacenes.filter((a) => contienePalabras(`${a.nombre} ${a.ubicacion}`, busqueda)), [almacenes, busqueda]);

  const eliminar = async (a) => {
    if (!(await confirmar({ titulo: `¿Eliminar el almacén ${a.nombre}?`, texto: 'Ya no podrás elegirlo al registrar compras ni movimientos.', confirmar: 'Eliminar almacén' }))) return;
    const r = await pedir(`/api/almacenes/${a.id}`, { metodo: 'DELETE' });
    if (!r.ok) { toast(r.mensaje, 'error'); return; }
    toast('Almacén eliminado');
    recargar();
  };

  const acciones = (a) => (
    <Acciones>
      <BotonIcono icono={Pencil} etiqueta={`Editar ${a.nombre}`} onClick={() => setFormulario({ abierto: true, almacen: a })} />
      <BotonIcono icono={Trash2} tono="peligro" etiqueta={`Eliminar ${a.nombre}`} onClick={() => eliminar(a)} />
    </Acciones>
  );
  const columnas = [
    { name: 'Almacén', selector: (a) => a.nombre, sortable: true, grow: 1.6, cell: (a) => <span className="break-words font-semibold text-slate-950">{a.nombre}</span> },
    { name: 'Ubicación', selector: (a) => a.ubicacion, sortable: true, grow: 2.4, cell: (a) => <span className="break-words">{a.ubicacion}</span> },
    { name: 'Creado', selector: (a) => a.created_at ?? '', sortable: true, width: '140px', cell: (a) => <span className="tabular-nums text-slate-600">{fechaCorta(a.created_at)}</span> },
    { name: '', width: '116px', right: true, cell: acciones },
  ];

  return (
    <Pagina titulo="Almacenes" descripcion="Dónde guardas la mercadería. Cada uno lleva su propio stock."
      acciones={<Boton variante="primario" icono={Plus} onClick={crear}>Nuevo almacén</Boton>}>
      <AvisoError onReintentar={recargar}>{error}</AvisoError>
      <ListaConTabla filtros={<Buscador valor={busqueda} onCambio={setBusqueda} placeholder="Nombre o ubicación" />} resumen={!cargando && filtrados.length > 0 && plural(filtrados.length, 'almacén', 'almacenes')}>
        <Lista corte="md" columnas={columnas} datos={filtrados} cargando={cargando} buscando={Boolean(busqueda.trim())}
          vacio={<Vacio icono={Warehouse} titulo="Aún no tienes almacenes" detalle="Crea el primero para registrar compras y llevar el stock."><Boton variante="primario" icono={Plus} onClick={crear}>Crear el primero</Boton></Vacio>}
          tarjeta={(a) => <div className="flex items-center gap-3"><DosLineas titulo={a.nombre} detalle={a.ubicacion} className="flex-1" /><div className="shrink-0">{acciones(a)}</div></div>} />
      </ListaConTabla>
      <AlmacenModal abierto={formulario.abierto} almacen={formulario.almacen} onCerrar={cerrar} onGuardado={() => { cerrar(); recargar(); }} />
    </Pagina>
  );
};

export default AlmacenesIndex;
