// Promociones de la empresa (solo quien administra). El punto de venta las aplica solo.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import DataTable from 'react-data-table-component';
import Swal from 'sweetalert2';
import { ChevronDown, Lock, Pause, Pencil, Play, Plus, Search, Trash2 } from 'lucide-react';
import MainLayout from '@/Layouts/MainLayout';
import { cn } from '@/lib/utils';
import { toast } from '@/Pages/ArticuloManage/hooks/useArticulos';
import { AvisoError, Boton, BotonIcono, Entrada, claseBoton, claseInput } from '@/Pages/Caja/components/comunes';
import { pedir } from '@/Pages/Caja/utils/caja';
import { contienePalabras, estilosTabla } from '@/Pages/Caja/utils/tabla';
import PromocionForm from './components/PromocionForm';
import { ESTADOS, regla, textoDias, textoFechas } from './utils/promocion';

const POR_PAGINA = 15;
const ORDEN = { vigente: 0, programada: 1, pausada: 2, vencida: 3 };

// Aquí y no en utils: Tailwind solo lee clases de los .jsx.
const COLOR = {
  vigente: { texto: 'text-green-700', punto: 'bg-green-600' },
  programada: { texto: 'text-marca-700', punto: 'bg-marca-600' },
  pausada: { texto: 'text-amber-700', punto: 'bg-amber-500' },
  vencida: { texto: 'text-slate-600', punto: 'bg-slate-400' },
};

const Estado = ({ promocion }) => {
  const color = COLOR[promocion.estado];
  return (
    <span className="block">
      <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap font-medium', color.texto)}>
        <span className={cn('h-2 w-2 rounded-full', color.punto)} aria-hidden="true" /> {ESTADOS[promocion.estado].nombre}
      </span>
      {promocion.estado === 'vigente' && !promocion.aplica_hoy && <span className="block text-slate-600">Hoy no toca</span>}
    </span>
  );
};

const alcance = (p) => (p.alcance === 'todo' ? 'Toda la tienda' : p.alcance === 'familia' ? `Familia ${p.familia}` : p.articulo.nombre);

const PromocionesIndex = () => {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState(null);
  const [busqueda, setBusqueda] = useState('');
  const [estado, setEstado] = useState('');
  const [visibles, setVisibles] = useState(POR_PAGINA);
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
    const ok = await Swal.fire({
      title: `¿Eliminar “${p.nombre}”?`,
      text: 'Deja de aplicarse desde ahora. Las ventas que ya la usaron no cambian. Si puede volver, mejor páusala.',
      icon: 'warning', showCancelButton: true, confirmButtonText: 'Sí, eliminar', cancelButtonText: 'Cancelar', confirmButtonColor: '#dc2626',
    });
    if (!ok.isConfirmed) return;
    const r = await pedir(`/api/promociones/${p.id}`, { metodo: 'DELETE' });
    if (r.ok || r.status === 404) {
      setDatos((d) => ({ ...d, promociones: d.promociones.filter((x) => x.id !== p.id) }));
      toast('Promoción eliminada');
    } else toast(r.mensaje, 'error');
  };

  const editar = (p) => setFormulario({ abierto: true, promocion: p });
  const crear = () => setFormulario({ abierto: true, promocion: null });

  if (error?.prohibido) {
    return (
      <MainLayout>
        <Head title="Promociones" />
        <section className="mx-auto mt-6 max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:mt-16 sm:p-8">
          <Lock className="h-7 w-7 text-slate-500" aria-hidden="true" />
          <h1 className="mt-3 text-2xl font-bold text-slate-950">Solo quien administra maneja las promociones</h1>
          <p className="mt-1 text-base text-slate-600">Las que estén vigentes se aplican solas en el punto de venta.</p>
          <Link href="/pos" className={claseBoton('primario', 'mt-6')}>Ir a vender</Link>
        </section>
      </MainLayout>
    );
  }

  // Pausar solo tiene sentido si todavía puede aplicarse.
  const botonPausa = (p) => p.estado !== 'vencida';
  const columnas = [
    {
      name: 'Promoción', selector: (p) => p.nombre, sortable: true, grow: 2, minWidth: '200px',
      cell: (p) => <div className="py-2"><p className="break-words font-semibold text-slate-950">{p.nombre}</p>{regla(p) !== p.nombre && <p className="text-slate-600">{regla(p)}</p>}</div>,
    },
    { name: 'Se aplica a', selector: alcance, sortable: true, grow: 2, minWidth: '170px', wrap: true, cell: (p) => <span className="break-words py-2">{alcance(p)}</span> },
    {
      name: 'Cuándo', selector: (p) => p.inicia, sortable: true, grow: 2, minWidth: '220px',
      cell: (p) => <div className="py-2"><p className="tabular-nums">{textoFechas(p)}</p>{p.dias?.length > 0 && <p className="text-slate-600">{textoDias(p.dias)}</p>}</div>,
    },
    { name: 'Estado', selector: (p) => ORDEN[p.estado], sortable: true, minWidth: '130px', cell: (p) => <Estado promocion={p} /> },
    {
      name: '', width: '156px', right: true,
      cell: (p) => (
        <div className="flex">
          {botonPausa(p) && <BotonIcono icono={p.activa ? Pause : Play} etiqueta={`${p.activa ? 'Pausar' : 'Reanudar'} ${p.nombre}`} disabled={ocupada === p.id} onClick={() => alternar(p)} />}
          <BotonIcono icono={Pencil} etiqueta={`Editar ${p.nombre}`} onClick={() => editar(p)} />
          <BotonIcono icono={Trash2} etiqueta={`Eliminar ${p.nombre}`} onClick={() => eliminar(p)} />
        </div>
      ),
    },
  ];

  const sinCoincidencias = <p className="w-full py-10 text-center text-base text-slate-600">Ninguna promoción coincide con tu búsqueda.</p>;

  return (
    <MainLayout>
      <Head title="Promociones" />
      <div className="w-full space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-950">Promociones</h1>
            <p className="mt-0.5 max-w-[70ch] text-base text-slate-600">Se aplican solas al vender. Si un artículo entra en varias, se usa la que más le rebaja al cliente.</p>
          </div>
          <Boton variante="primario" icono={Plus} disabled={!datos} onClick={crear}>Nueva promoción</Boton>
        </div>

        <AvisoError onReintentar={cargar}>{error?.mensaje}</AvisoError>

        {!datos ? !error && (
          <div className="space-y-3 rounded-xl bg-white p-6 shadow-sm motion-safe:animate-pulse" role="status" aria-label="Cargando promociones">
            {[0, 1, 2, 3].map((i) => <div key={i} className="h-14 rounded-lg bg-slate-100" />)}
          </div>
        ) : promociones.length === 0 ? (
          <Entrada>
            <section className="rounded-xl bg-white px-6 py-14 text-center shadow-sm">
              <h2 className="text-xl font-bold text-slate-950">Aún no tienes promociones</h2>
              <p className="mx-auto mt-1 max-w-[52ch] text-base text-slate-600">Crea un 3 x 2, un precio especial o un descuento por cantidad. La cajera no tiene que recordarlo: el total sale con la rebaja.</p>
              <Boton variante="primario" icono={Plus} className="mt-5" onClick={crear}>Crear la primera</Boton>
            </section>
          </Entrada>
        ) : (
          <Entrada>
            <section className="rounded-xl bg-white p-4 shadow-sm sm:p-6">
              <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:justify-between">
                <div className="relative sm:w-80">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-500" aria-hidden="true" />
                  <input type="search" value={busqueda} aria-label="Buscar promoción" placeholder="Nombre, artículo o familia"
                    onChange={(e) => { setBusqueda(e.target.value); setVisibles(POR_PAGINA); }} className={claseInput(false, 'mt-0 pl-10')} />
                </div>
                <select value={estado} aria-label="Filtrar por estado" onChange={(e) => { setEstado(e.target.value); setVisibles(POR_PAGINA); }} className={claseInput(false, 'mt-0 pr-9 sm:w-56')}>
                  <option value="">Todas ({promociones.length})</option>
                  {Object.entries(ESTADOS).map(([clave, e]) => <option key={clave} value={clave}>{e.plural} ({cuantas[clave] ?? 0})</option>)}
                </select>
              </div>

              <div className="hidden xl:block">
                <DataTable columns={columnas} data={filtradas} customStyles={estilosTabla} noDataComponent={sinCoincidencias} highlightOnHover
                  pagination paginationPerPage={POR_PAGINA} paginationComponentOptions={{ rowsPerPageText: 'Filas por página', rangeSeparatorText: 'de' }} />
              </div>

              <div className="xl:hidden">
                {filtradas.length === 0 ? sinCoincidencias : (
                  <ul className="divide-y divide-slate-200 border-t border-slate-200">
                    {filtradas.slice(0, visibles).map((p) => (
                      <li key={p.id} className="py-4 text-[15px]">
                        <div className="flex items-start justify-between gap-3">
                          <p className="min-w-0 break-words text-base font-semibold text-slate-950">{p.nombre}</p>
                          <Estado promocion={p} />
                        </div>
                        {regla(p) !== p.nombre && <p className="text-slate-800">{regla(p)}</p>}
                        <p className="break-words text-slate-600">{alcance(p)}</p>
                        <p className="tabular-nums text-slate-600">{textoFechas(p)}{p.dias?.length > 0 && `. ${textoDias(p.dias)}`}</p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          <Boton icono={Pencil} onClick={() => editar(p)}>Editar</Boton>
                          {botonPausa(p) && <Boton icono={p.activa ? Pause : Play} disabled={ocupada === p.id} onClick={() => alternar(p)}>{p.activa ? 'Pausar' : 'Reanudar'}</Boton>}
                          <BotonIcono icono={Trash2} etiqueta={`Eliminar ${p.nombre}`} onClick={() => eliminar(p)} />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
                {filtradas.length > visibles && <Boton icono={ChevronDown} className="mt-3 w-full" onClick={() => setVisibles((n) => n + POR_PAGINA)}>Ver más promociones</Boton>}
              </div>
            </section>
          </Entrada>
        )}
      </div>

      {datos && (
        <PromocionForm isOpen={formulario.abierto} promocion={formulario.promocion} familias={datos.familias} hoy={datos.hoy}
          onClose={() => setFormulario((f) => ({ ...f, abierto: false }))}
          onGuardada={(r) => { setFormulario((f) => ({ ...f, abierto: false })); reemplazar(r.promocion); toast(r.message); }} />
      )}
    </MainLayout>
  );
};

export default PromocionesIndex;
