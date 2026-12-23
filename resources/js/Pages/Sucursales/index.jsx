// Sucursales (establecimientos) de la empresa activa.
import React, { useMemo, useState } from 'react';
import { usePage } from '@inertiajs/react';
import { Pencil, Plus, Store, Trash2 } from 'lucide-react';
import { Acciones, Aviso, AvisoError, Boton, BotonIcono, Buscador, Insignia, ListaConTabla, Pagina, Vacio, confirmar, toast } from '@/Components/kit';
import { pedir } from '@/Pages/Caja/utils/caja';
import { contienePalabras } from '@/Pages/Caja/utils/tabla';
import { DosLineas, Lista, plural } from '@/Pages/Compras/components/Lista';
import { useLista } from '@/Pages/Compras/hooks/useCompras';
import SucursalModal from './components/SucursalModal';

/** Lo que le falta para la facturación electrónica; null si está completa. */
const falta = (s) => (!s.cod_establecimiento ? 'Falta el código' : !s.ubigeo || !s.distrito ? 'Falta el distrito' : null);
const loQueFalta = (s) => [!s.cod_establecimiento && 'el código de SUNAT', (!s.ubigeo || !s.distrito) && 'el distrito'].filter(Boolean).join(' y ');
const lugar = (s) => [s.distrito, s.provincia, s.departamento].filter(Boolean).join(', ');

const Estado = ({ sucursal: s }) => (falta(s) ? <Insignia tono="alerta">{falta(s)}</Insignia> : <Insignia tono="bien">Completa</Insignia>);
const codigo = (s) => (s.cod_establecimiento ? `Código ${s.cod_establecimiento}${s.cod_establecimiento === '0000' ? ', domicilio fiscal' : ''}` : 'Sin código de establecimiento');

const SucursalesIndex = () => {
  const { ubigeo } = usePage().props;
  const { datos: sucursales, cargando, error, recargar } = useLista('/api/sucursales');
  const [busqueda, setBusqueda] = useState('');
  const [formulario, setFormulario] = useState({ abierto: false, sucursal: null });
  const cerrar = () => setFormulario((f) => ({ ...f, abierto: false }));
  const crear = () => setFormulario({ abierto: true, sucursal: null });
  const editar = (s) => setFormulario({ abierto: true, sucursal: s });

  const filtradas = useMemo(() => sucursales.filter((s) => contienePalabras([s.nombre, s.direccion, s.cod_establecimiento, s.ubigeo, lugar(s)].join(' '), busqueda)), [sucursales, busqueda]);
  const pendientes = sucursales.filter(falta);

  const eliminar = async (s) => {
    if (!(await confirmar({ titulo: `¿Eliminar la sucursal ${s.nombre}?`, texto: 'Dejará de aparecer en el sistema.', confirmar: 'Eliminar sucursal' }))) return;
    const r = await pedir(`/api/sucursales/${s.id}`, { metodo: 'DELETE' });
    if (!r.ok) { toast(r.mensaje, 'error'); return; }
    toast(r.data.message || 'Sucursal eliminada');
    recargar();
  };

  const acciones = (s) => (
    <Acciones>
      <BotonIcono icono={Pencil} etiqueta={`Editar ${s.nombre}`} onClick={() => editar(s)} />
      <BotonIcono icono={Trash2} tono="peligro" etiqueta={`Eliminar ${s.nombre}`} onClick={() => eliminar(s)} />
    </Acciones>
  );
  const columnas = [
    { name: 'Sucursal', selector: (s) => s.nombre, sortable: true, grow: 1.8, cell: (s) => <DosLineas titulo={s.nombre} detalle={codigo(s)} /> },
    { name: 'Dirección', selector: (s) => s.direccion ?? '', sortable: true, grow: 2.4, cell: (s) => <div className="min-w-0"><p className="break-words">{s.direccion || 'Sin dirección'}</p>{lugar(s) && <p className="break-words text-sm text-slate-600">{lugar(s)}</p>}</div> },
    { name: 'Datos para SUNAT', selector: (s) => falta(s) ?? '', sortable: true, width: '190px', cell: (s) => <Estado sucursal={s} /> },
    { name: '', width: '116px', right: true, cell: acciones },
  ];

  return (
    <Pagina titulo="Sucursales" descripcion="Tus locales, con la dirección que sale impresa en los comprobantes."
      acciones={<Boton variante="primario" icono={Plus} onClick={crear}>Nueva sucursal</Boton>}>
      <AvisoError onReintentar={recargar}>{error}</AvisoError>
      {pendientes.length > 0 && (
        <Aviso tono="alerta" acciones={pendientes.length === 1 && <Boton tamano="sm" className="hidden sm:inline-flex" onClick={() => editar(pendientes[0])}>Completar datos</Boton>}>
          {pendientes.length === 1
            ? <>A la sucursal <strong className="font-semibold">{pendientes[0].nombre}</strong> le {pendientes[0].cod_establecimiento || (pendientes[0].ubigeo && pendientes[0].distrito) ? 'falta' : 'faltan'} {loQueFalta(pendientes[0])}. La facturación electrónica lo pide.</>
            : `A ${pendientes.length} sucursales les faltan datos que pide la facturación electrónica: el código de SUNAT o el distrito.`}
        </Aviso>
      )}
      <ListaConTabla filtros={<Buscador valor={busqueda} onCambio={setBusqueda} placeholder="Nombre, dirección o distrito" />} resumen={!cargando && filtradas.length > 0 && plural(filtradas.length, 'sucursal', 'sucursales')}>
        <Lista columnas={columnas} datos={filtradas} cargando={cargando} buscando={Boolean(busqueda.trim())}
          vacio={<Vacio icono={Store} titulo="Aún no tienes sucursales" detalle="Crea tu primer local para poder agregarle almacenes y cajas."><Boton variante="primario" icono={Plus} onClick={crear}>Crear la primera</Boton></Vacio>}
          tarjeta={(s) => (
            <>
              <div className="flex items-start gap-3"><DosLineas titulo={s.nombre} detalle={codigo(s)} className="flex-1" /><div className="shrink-0">{acciones(s)}</div></div>
              <p className="mt-2 break-words">{s.direccion || 'Sin dirección'}{lugar(s) && <span className="block text-sm text-slate-600">{lugar(s)}</span>}</p>
              <div className="mt-2"><Estado sucursal={s} /></div>
            </>
          )} />
      </ListaConTabla>
      <SucursalModal isOpen={formulario.abierto} sucursal={formulario.sucursal} ubigeo={ubigeo} onClose={cerrar}
        onGuardado={(mensaje) => { cerrar(); toast(mensaje || 'Sucursal guardada'); recargar(); }} />
    </Pagina>
  );
};

export default SucursalesIndex;
