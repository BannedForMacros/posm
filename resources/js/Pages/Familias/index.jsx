// Familias y subfamilias de la empresa activa: cada familia con las suyas y cuántos artículos tiene.
import React, { useMemo, useState } from 'react';
import { FolderTree, Pencil, Plus, SearchX, Trash2 } from 'lucide-react';
import { Acciones, AvisoError, Boton, BotonIcono, Buscador, Entrada, Esqueleto, Ilustracion, ListaConTabla, Pagina, Vacio, ilustracionDe } from '@/Components/kit';
import { foco } from '@/Components/kit/base';
import { cn } from '@/lib/utils';
import { contar } from '@/Pages/ArticuloManage/utils/articulo';
import { useArticulos } from '@/Pages/ArticuloManage/hooks/useArticulos';
import { useFamilias } from './hooks/useFamilias';
import { CreateModal } from './components/CreateModal';

const ficha = 'inline-flex min-h-[36px] max-w-full items-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors duration-150';

const Familia = ({ familia, subfamilias, articulos, onEditar, onAgregar, onEliminar }) => {
  const total = articulos.length;
  const enSub = (cod) => articulos.filter((a) => a.codsubfamilia === cod.slice(3)).length;
  // El dibujo sale del nombre de la familia o, si no dice nada, del de sus subfamilias.
  const dibujo = ilustracionDe(familia.familia, subfamilias.map((s) => s.subfamilia).join(' '));
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-3 px-5 py-4 transition-colors duration-150 hover:bg-slate-50/70 lg:grid-cols-[minmax(220px,300px)_minmax(0,1fr)_auto]">
      <div className="flex min-w-0 items-center gap-3">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-lg bg-slate-100"><Ilustracion tipo={dibujo} className="h-9 w-9" /></span>
        <div className="min-w-0">
          <h2 className="break-words font-semibold leading-snug text-slate-950">{familia.familia}</h2>
          <p className="text-sm text-slate-600">Código {familia.codfamilia} · {total ? contar(total, 'artículo') : 'sin artículos'}</p>
        </div>
      </div>
      <div className="col-span-2 flex flex-wrap gap-2 lg:order-none lg:col-span-1 max-lg:order-last">
        {subfamilias.map((s) => (
          <button key={s.codfamilia} type="button" onClick={() => onEditar(s)} title={`Editar ${s.subfamilia}`} className={cn(ficha, 'bg-slate-100 text-slate-800 hover:bg-marca-50 hover:text-marca-800', foco)}>
            <span className="truncate">{s.subfamilia}</span>
            <span className="tabular-nums text-slate-600" aria-label={contar(enSub(s.codfamilia), 'artículo')}>{enSub(s.codfamilia)}</span>
          </button>
        ))}
        <button type="button" onClick={onAgregar} aria-label={`Agregar subfamilia a ${familia.familia}`} className={cn(ficha, 'border border-dashed border-slate-300 text-slate-700 hover:border-marca-500 hover:text-marca-700', foco)}>
          <Plus className="h-4 w-4" aria-hidden="true" />Subfamilia
        </button>
      </div>
      <Acciones>
        <BotonIcono icono={Pencil} etiqueta={`Editar ${familia.familia}`} onClick={() => onEditar(familia)} />
        <BotonIcono icono={Trash2} etiqueta={`Eliminar ${familia.familia}`} tono="peligro" onClick={() => onEliminar(familia)} />
      </Acciones>
    </li>
  );
};

const Familias = () => {
  const { familias, loading, error, fetchFamilias, crearFamilia, actualizarFamilia, eliminarFamilia } = useFamilias();
  const { articulos } = useArticulos();
  const [busqueda, setBusqueda] = useState('');
  const [modal, setModal] = useState({ abierto: false, editar: null, padre: null });

  const padres = useMemo(
    () => familias.filter((f) => f.codfamilia.length === 3)
      .sort((a, b) => a.familia.localeCompare(b.familia, 'es', { sensitivity: 'base' })),
    [familias]
  );

  // Cada familia con sus subfamilias. Si solo coincide una subfamilia, se muestra su familia con esa sola.
  const grupos = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    const coincide = (...v) => v.some((x) => String(x ?? '').toLowerCase().includes(q));
    return padres.map((familia) => {
      const hijas = familias.filter((f) => f.codfamilia.length === 6 && f.codfamilia.startsWith(familia.codfamilia))
        .sort((a, b) => String(a.subfamilia).localeCompare(String(b.subfamilia), 'es', { sensitivity: 'base' }));
      if (!q || coincide(familia.familia, familia.codfamilia)) return { familia, hijas };
      const halladas = hijas.filter((h) => coincide(h.subfamilia, h.codfamilia));
      return halladas.length ? { familia, hijas: halladas } : null;
    }).filter(Boolean);
  }, [padres, familias, busqueda]);

  const abrir = (cfg = {}) => setModal({ abierto: true, editar: null, padre: null, ...cfg });
  const cerrar = () => setModal((m) => ({ ...m, abierto: false }));
  const subfamilias = familias.length - padres.length;
  const sinFamilia = articulos.filter((a) => !a.codfamilia).length;

  return (
    <Pagina titulo="Familias" descripcion="Agrupa tus artículos para encontrarlos rápido. Toca una subfamilia para cambiarla."
      acciones={<Boton variante="primario" icono={Plus} onClick={() => abrir()} className="max-sm:w-full">Nueva familia</Boton>}>
      <AvisoError onReintentar={fetchFamilias}>{error}</AvisoError>

      <ListaConTabla
        filtros={<Buscador valor={busqueda} onCambio={setBusqueda} placeholder="Buscar familia o subfamilia" />}
        resumen={loading ? null : `${contar(padres.length, 'familia')} · ${contar(subfamilias, 'subfamilia')}${sinFamilia ? ` · ${contar(sinFamilia, 'artículo')} sin familia` : ''}`}
      >
        <div className="border-t border-slate-200">
          {loading ? (
            <div className="space-y-3 p-5" role="status" aria-label="Cargando">{Array.from({ length: 5 }).map((_, i) => <Esqueleto key={i} className="h-14" />)}</div>
          ) : grupos.length ? (
            <Entrada>
              <ul className="divide-y divide-slate-100">
                {grupos.map(({ familia, hijas }) => (
                  <Familia key={familia.codfamilia} familia={familia} subfamilias={hijas} articulos={articulos.filter((a) => a.codfamilia === familia.codfamilia)}
                    onEditar={(fila) => abrir({ editar: fila })} onAgregar={() => abrir({ padre: familia.codfamilia })} onEliminar={eliminarFamilia} />
                ))}
              </ul>
            </Entrada>
          ) : busqueda.trim() ? (
            <Vacio icono={SearchX} titulo="Sin coincidencias" detalle="Prueba con otra palabra." />
          ) : !error && (
            <Vacio icono={FolderTree} titulo="Aún no hay familias" detalle="Empieza por las grandes, como Abarrotes o Limpieza; luego agrega subfamilias si las necesitas.">
              <Boton variante="primario" icono={Plus} onClick={() => abrir()}>Crear la primera familia</Boton>
            </Vacio>
          )}
        </div>
      </ListaConTabla>

      <CreateModal
        isOpen={modal.abierto}
        onClose={cerrar}
        editar={modal.editar}
        padre={modal.padre}
        familias={padres}
        onEliminar={eliminarFamilia}
        onGuardar={(datos) => (modal.editar ? actualizarFamilia(modal.editar.codfamilia, datos) : crearFamilia(datos))}
      />
    </Pagina>
  );
};

export default Familias;
