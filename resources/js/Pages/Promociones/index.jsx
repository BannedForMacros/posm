// Promociones de la empresa (solo quien administra). El punto de venta las aplica solo.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BadgePercent, Lock, Pause, Pencil, Play, Plus, Store, Tags, Trash2 } from 'lucide-react';
import { Acciones, AvisoError, Boton, BotonIcono, Buscador, Insignia, ListaConTabla, Pagina, Pestanas, Tarjeta, Vacio, confirmar, toast } from '@/Components/kit';
import { pedir } from '@/Pages/Caja/utils/caja';
import { contienePalabras } from '@/Pages/Caja/utils/tabla';
import { DosLineas, FotoArticulo, Lista, plural } from '@/Pages/Compras/components/Lista';
import { formatoSoles } from '@/Pages/Ventas/utils/venta';
import Etiqueta from './components/Etiqueta';
import PromocionForm from './components/PromocionForm';
import { ESTADOS, regla, textoDias, textoFechas } from './utils/promocion';

const ORDEN = { vigente: 0, programada: 1, pausada: 2, vencida: 3 };
const TONO = { vigente: 'bien', programada: 'marca', pausada: 'alerta', vencida: 'neutro' };

const Estado = ({ promocion: p }) => (
  <span className="block">
    <Insignia tono={TONO[p.estado]}>{ESTADOS[p.estado].nombre}</Insignia>
    {p.estado === 'vigente' && !p.aplica_hoy && <span className="mt-1 block text-sm text-slate-600">Hoy no toca</span>}
  </span>
);

const alcance = (p) => (p.alcance === 'todo' ? 'Toda la tienda' : p.alcance === 'familia' ? `Familia ${p.familia}` : p.articulo.nombre);
const Alcance = ({ promocion: p }) => {
  const Icono = p.alcance === 'todo' ? Store : Tags;
  return (
    <div className="flex min-w-0 items-center gap-3">
      {p.alcance === 'articulo' ? <FotoArticulo nombre={p.articulo.nombre} /> : <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-600"><Icono className="h-5 w-5" aria-hidden="true" /></span>}
      <div className="min-w-0"><p className="break-words">{alcance(p)}</p>{p.articulo?.precio > 0 && <p className="text-sm tabular-nums text-slate-600">Normal {formatoSoles(p.articulo.precio)}</p>}</div>
    </div>
  );
};

const PromocionesIndex = () => {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState(null);
  const [busqueda, setBusqueda] = useState('');
  const [estado, setEstado] = useState('');
  const [formulario, setFormulario] = useState({ abierto: false, promocion: null });
  const [ocupada, setOcupada] = useState(null);

  const cargar = useCallback(async () => {
    const r = await pedir('/api/promociones');
    setError(r.ok ? null : { prohibido: r.status === 403, mensaje: r.mensaje });
    if (r.ok) setDatos(r.data);
  }, []);
  useEffect(() => { cargar(); }, [cargar]);

  const promociones = useMemo(() => [...(datos?.promociones ?? [])].sort((a, b) => ORDEN[a.estado] - ORDEN[b.estado] || b.id - a.id), [datos]);
  const cuantas = useMemo(() => promociones.reduce((a, p) => ({ ...a, [p.estado]: (a[p.estado] ?? 0) + 1 }), {}), [promociones]);
  const filtradas = useMemo(
    () => promociones.filter((p) => (!estado || p.estado === estado) && contienePalabras(`${p.nombre} ${regla(p)} ${alcance(p)} ${p.articulo?.codigo ?? ''}`, busqueda)),
    [promociones, estado, busqueda],
  );

  const reemplazar = (p) => setDatos((d) => ({
    ...d, promociones: d.promociones.some((x) => x.id === p.id) ? d.promociones.map((x) => (x.id === p.id ? p : x)) : [p, ...d.promociones],
  }));

  const alternar = async (p) => {
    if (ocupada) return;
    setOcupada(p.id);
    const r = await pedir(`/api/promociones/${p.id}/activa`, { metodo: 'PATCH', cuerpo: { activa: !p.activa } });
    setOcupada(null);
    if (r.ok) { reemplazar(r.data.promocion); toast(r.data.message); } else toast(r.mensaje, 'error');
  };

  const eliminar = async (p) => {
    if (!(await confirmar({
      titulo: `¿Eliminar “${p.nombre}”?`, confirmar: 'Eliminar promoción',
      texto: 'Deja de aplicarse desde ahora. Las ventas que ya la usaron no cambian. Si puede volver, mejor páusala.',
    }))) return;
    const r = await pedir(`/api/promociones/${p.id}`, { metodo: 'DELETE' });
    if (r.ok || r.status === 404) {
      setDatos((d) => ({ ...d, promociones: d.promociones.filter((x) => x.id !== p.id) }));
      toast('Promoción eliminada');
    } else toast(r.mensaje, 'error');
  };

  const crear = () => setFormulario({ abierto: true, promocion: null });
  const descripcion = 'Se aplican solas al vender. Si un artículo entra en varias, se usa la que más le rebaja al cliente.';

  if (error?.prohibido) {
    return (
      <Pagina titulo="Promociones" descripcion="Las que estén vigentes se aplican solas en el punto de venta.">
        <Tarjeta sinRelleno><Vacio icono={Lock} titulo="Solo quien administra maneja las promociones" detalle="Si necesitas una rebaja, pídesela a tu administrador."><Boton variante="primario" href="/pos">Ir a vender</Boton></Vacio></Tarjeta>
      </Pagina>
    );
  }

  const acciones = (p) => (
    <Acciones>
      {/* Pausar solo tiene sentido si todavía puede aplicarse. */}
      {p.estado !== 'vencida' && <BotonIcono icono={p.activa ? Pause : Play} etiqueta={`${p.activa ? 'Pausar' : 'Reanudar'} ${p.nombre}`} disabled={ocupada === p.id} onClick={() => alternar(p)} />}
      <BotonIcono icono={Pencil} etiqueta={`Editar ${p.nombre}`} onClick={() => setFormulario({ abierto: true, promocion: p })} />
      <BotonIcono icono={Trash2} tono="peligro" etiqueta={`Eliminar ${p.nombre}`} onClick={() => eliminar(p)} />
    </Acciones>
  );
  const apagada = (p) => p.estado === 'pausada' || p.estado === 'vencida';
  const nombre = (p) => <DosLineas titulo={p.nombre} detalle={regla(p) !== p.nombre && regla(p)} />;
  const cuando = (p) => <div className="min-w-0 tabular-nums"><p>{textoFechas(p)}</p><p className="text-sm text-slate-600">{textoDias(p.dias)}</p></div>;
  const columnas = [
    { name: 'Promoción', selector: (p) => p.nombre, sortable: true, grow: 2.2, cell: (p) => <div className="flex min-w-0 items-center gap-4"><Etiqueta promocion={p} apagada={apagada(p)} />{nombre(p)}</div> },
    { name: 'Se aplica a', selector: alcance, sortable: true, grow: 1.8, cell: (p) => <Alcance promocion={p} /> },
    { name: 'Cuándo', selector: (p) => p.inicia, sortable: true, grow: 1.6, cell: cuando },
    { name: 'Estado', selector: (p) => ORDEN[p.estado], sortable: true, width: '150px', cell: (p) => <Estado promocion={p} /> },
    { name: '', width: '156px', right: true, cell: acciones },
  ];

  return (
    <Pagina titulo="Promociones" descripcion={descripcion} acciones={<Boton variante="primario" icono={Plus} disabled={!datos} onClick={crear}>Nueva promoción</Boton>}>
      <AvisoError onReintentar={cargar}>{error?.mensaje}</AvisoError>
      {!(error && !datos) && (
        <ListaConTabla
          filtros={promociones.length > 0 && (
            <>
              <Pestanas valor={estado} onCambio={setEstado} etiqueta="Estado de la promoción"
                opciones={[{ valor: '', nombre: 'Todas', cuenta: promociones.length }, ...Object.entries(ESTADOS).filter(([clave]) => cuantas[clave] || clave === estado).map(([valor, e]) => ({ valor, nombre: e.plural, cuenta: cuantas[valor] ?? 0 }))]} />
              <Buscador valor={busqueda} onCambio={setBusqueda} placeholder="Nombre, artículo o familia" className="order-first sm:order-none" />
            </>
          )}
          resumen={filtradas.length > 0 && plural(filtradas.length, 'promoción', 'promociones')}>
          <Lista corte="xl" columnas={columnas} datos={filtradas} cargando={!datos} buscando={Boolean(busqueda.trim() || estado)} porPagina={15}
            vacio={<Vacio icono={BadgePercent} titulo="Aún no tienes promociones" detalle="Crea un 3 × 2, un precio especial o un descuento por cantidad. La cajera no tiene que recordarlo: el total sale con la rebaja."><Boton variante="primario" icono={Plus} onClick={crear}>Crear la primera</Boton></Vacio>}
            tarjeta={(p) => (
              <>
                <div className="flex items-start gap-3"><Etiqueta promocion={p} apagada={apagada(p)} /><div className="min-w-0 flex-1">{nombre(p)}<div className="mt-1.5"><Estado promocion={p} /></div></div></div>
                <div className="mt-3 flex items-center justify-between gap-2"><Alcance promocion={p} /><div className="shrink-0">{acciones(p)}</div></div>
                <div className="mt-2">{cuando(p)}</div>
              </>
            )} />
        </ListaConTabla>
      )}

      {datos && (
        <PromocionForm isOpen={formulario.abierto} promocion={formulario.promocion} familias={datos.familias} hoy={datos.hoy}
          onClose={() => setFormulario((f) => ({ ...f, abierto: false }))}
          onGuardada={(r) => { setFormulario((f) => ({ ...f, abierto: false })); reemplazar(r.promocion); toast(r.message); }} />
      )}
    </Pagina>
  );
};

export default PromocionesIndex;
