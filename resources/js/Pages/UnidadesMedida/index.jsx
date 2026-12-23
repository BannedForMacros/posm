// Mantenedor de unidades de medida: las del sistema (solo lectura) + las propias de la empresa.
import React, { useEffect, useId, useMemo, useState } from 'react';
import { usePage } from '@inertiajs/react';
import { Lock, Pencil, Plus, Ruler, Trash2 } from 'lucide-react';
import { AvisoError, Boton, BotonIcono, Buscador, Campo, Insignia, Interruptor, ListaConTabla, Modal, Pagina, Pestanas, Vacio, claseInput, confirmar, toast } from '@/Components/kit';
import TablaLista, { columnaAcciones } from '@/Pages/ArticuloManage/components/TablaLista';
import { cargarUnidades, contar, erroresDeServidor } from '@/Pages/ArticuloManage/utils/articulo';

const VACIO = { unidad: '', siglasunat: 'NIU', abreviatura: '', estado: true };

const pedir = async (url, method, cuerpo) => {
  try {
    const r = await fetch(url, {
      method,
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
    });
    const data = await r.json().catch(() => ({}));
    return { ok: r.ok, status: r.status, data };
  } catch {
    return { ok: false, status: 0, data: { message: 'No se pudo conectar con el servidor.' } };
  }
};

const UnidadModal = ({ isOpen, unidad, codigosSunat, onClose, onGuardado }) => {
  const editando = Boolean(unidad);
  const idForm = useId();
  const [valores, setValores] = useState(VACIO);
  const [errores, setErrores] = useState({});
  const [guardando, setGuardando] = useState(false);
  const [errorGeneral, setErrorGeneral] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setValores(editando
      ? { unidad: unidad.unidad ?? '', siglasunat: unidad.siglasunat ?? 'NIU', abreviatura: unidad.abreviatura ?? '', estado: unidad.estado }
      : VACIO);
    setErrores({});
    setErrorGeneral('');
  }, [isOpen, unidad, editando]);

  const cambiar = (campo, valor) => {
    setValores((p) => ({ ...p, [campo]: valor }));
    setErrores((p) => (p[campo] ? { ...p, [campo]: undefined } : p));
  };

  const guardar = async (e) => {
    e?.preventDefault();
    if (guardando) return;
    const locales = {};
    if (valores.unidad.trim().length < 2) locales.unidad = 'Escribe el nombre (mínimo 2 caracteres).';
    if (!valores.siglasunat) locales.siglasunat = 'Elige el código SUNAT.';
    if (Object.keys(locales).length) {
      setErrores(locales);
      return;
    }
    setGuardando(true);
    setErrorGeneral('');
    const res = await pedir(
      editando ? `/api/unidades-medida/${unidad.codunidad}` : '/api/unidades-medida',
      editando ? 'PUT' : 'POST',
      valores
    );
    setGuardando(false);
    if (res.ok) {
      onGuardado(res.data.message);
      return;
    }
    if (res.status === 422) setErrores(erroresDeServidor(res.data));
    else setErrorGeneral(res.data.message || `Error ${res.status}`);
  };

  return (
    <Modal
      abierto={isOpen}
      onCerrar={onClose}
      bloqueado={guardando}
      titulo={editando ? 'Editar unidad de medida' : 'Nueva unidad de medida'}
      pie={(
        <>
          <Boton onClick={onClose} disabled={guardando}>Cancelar</Boton>
          <Boton type="submit" form={idForm} variante="primario" cargando={guardando}>{editando ? 'Guardar cambios' : 'Crear unidad'}</Boton>
        </>
      )}
    >
      <form id={idForm} onSubmit={guardar} noValidate className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_160px]">
        {errorGeneral && <AvisoError className="sm:col-span-2">{errorGeneral}</AvisoError>}
        <Campo etiqueta="Nombre" error={errores.unidad}>
          <input data-autofocus autoComplete="off" className={claseInput(errores.unidad)} value={valores.unidad} maxLength={100} placeholder="Ej. Saco 50 kg" onChange={(e) => cambiar('unidad', e.target.value)} />
        </Campo>
        <Campo etiqueta="Abreviatura" opcional error={errores.abreviatura}>
          <input autoComplete="off" className={claseInput(errores.abreviatura)} value={valores.abreviatura} maxLength={10} placeholder="Ej. Saco" onChange={(e) => cambiar('abreviatura', e.target.value)} />
        </Campo>
        <Campo etiqueta="Unidad equivalente en SUNAT" error={errores.siglasunat} ayuda="La que irá en tus comprobantes electrónicos. Si dudas, deja NIU." className="sm:col-span-2">
          <select className={claseInput(errores.siglasunat)} value={valores.siglasunat} onChange={(e) => cambiar('siglasunat', e.target.value)}>
            {codigosSunat.map((c) => <option key={c.codigo} value={c.codigo}>{c.codigo} · {c.descripcion}</option>)}
          </select>
        </Campo>
        {editando && (
          <Interruptor className="border-t border-slate-200 pt-4 sm:col-span-2" activo={Boolean(valores.estado)} onCambio={(v) => cambiar('estado', v)}
            etiqueta="Unidad activa" ayuda="Si la apagas ya no se podrá elegir al crear artículos." />
        )}
      </form>
    </Modal>
  );
};

const UnidadesMedida = () => {
  const { codigosSunat = [] } = usePage().props;
  const [unidades, setUnidades] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [tipo, setTipo] = useState('todas');
  const [formulario, setFormulario] = useState({ abierto: false, unidad: null });

  const cargar = async () => {
    setCargando(true);
    setError('');
    const res = await pedir('/api/unidades-medida?todas=1', 'GET');
    if (res.ok) setUnidades(Array.isArray(res.data) ? res.data : []);
    else setError(res.data.message || 'No se pudieron cargar las unidades.');
    setCargando(false);
  };

  useEffect(() => {
    cargar();
  }, []);

  const descripcionSunat = useMemo(() => Object.fromEntries(codigosSunat.map((c) => [c.codigo, c.descripcion])), [codigosSunat]);

  const propias = unidades.filter((u) => u.propia).length;
  const filtradas = useMemo(() => {
    const f = busqueda.trim().toLowerCase();
    return unidades.filter((u) => (tipo === 'todas' || (tipo === 'propias') === Boolean(u.propia))
      && (!f || [u.unidad, u.siglasunat, u.abreviatura, descripcionSunat[u.siglasunat]].some((v) => String(v ?? '').toLowerCase().includes(f))));
  }, [unidades, busqueda, tipo, descripcionSunat]);

  const abrir = (unidad = null) => setFormulario({ abierto: true, unidad });
  const cerrar = () => setFormulario((f) => ({ ...f, abierto: false }));

  const refrescarTodo = async (mensaje) => {
    cerrar();
    await cargar();
    cargarUnidades(true).catch(() => {}); // refresca la lista que usa "Nuevo artículo"
    if (mensaje) toast(mensaje);
  };

  const eliminar = async (u) => {
    if (!(await confirmar({ titulo: '¿Eliminar la unidad?', texto: `“${u.unidad}” se borrará y no se puede deshacer.`, confirmar: 'Eliminar unidad' }))) return;
    const res = await pedir(`/api/unidades-medida/${u.codunidad}`, 'DELETE');
    if (res.ok) refrescarTodo(res.data.message);
    else toast(res.data.message || 'No se pudo eliminar la unidad.', 'error');
  };

  const columnas = [
    {
      name: 'Unidad',
      selector: (r) => r.unidad,
      sortable: true,
      grow: 2,
      minWidth: '0px',
      cell: (r) => (
        <div className="flex min-w-0 items-center gap-3 py-0.5">
          <span className="grid h-10 w-14 shrink-0 place-items-center rounded-lg bg-slate-100 px-1 text-sm font-semibold text-slate-800"><span className="max-w-full truncate">{r.abreviatura || r.siglasunat}</span></span>
          <div className="min-w-0">
            <p className="break-words font-semibold text-slate-950 first-letter:uppercase">{r.unidad}</p>
            <p className="text-sm text-slate-600 min-[960px]:hidden">{r.siglasunat} · {contar(r.articulos, 'artículo')}</p>
            {!r.estado && <Insignia className="mt-1">Inactiva</Insignia>}
          </div>
        </div>
      ),
    },
    {
      name: 'Equivalencia SUNAT',
      selector: (r) => r.siglasunat,
      sortable: true,
      grow: 2,
      hide: 'md',
      cell: (r) => <span><span className="font-semibold text-slate-900">{r.siglasunat}</span>{descripcionSunat[r.siglasunat] && <span className="text-slate-600"> · {descripcionSunat[r.siglasunat]}</span>}</span>,
    },
    {
      name: 'Artículos que la usan',
      selector: (r) => r.articulos,
      sortable: true,
      right: true,
      width: '210px',
      hide: 'md',
      cell: (r) => (r.articulos ? <span className="font-medium text-slate-900">{r.articulos}</span> : <span className="text-slate-600">Ninguno</span>),
    },
    columnaAcciones(2.4, (r) => (r.propia ? (
      <>
        <BotonIcono icono={Pencil} etiqueta={`Editar ${r.unidad}`} onClick={() => abrir(r)} />
        <BotonIcono icono={Trash2} etiqueta={`Eliminar ${r.unidad}`} tono="peligro" onClick={() => eliminar(r)} />
      </>
    ) : (
      <span className="mr-2 inline-flex items-center gap-1.5 whitespace-nowrap text-sm text-slate-600" title="Las unidades del sistema son comunes a todas las empresas y no se cambian"><Lock className="h-3.5 w-3.5" aria-hidden="true" />Sistema</span>
    ))),
  ];

  return (
    <Pagina titulo="Unidades de medida" descripcion="Cómo se cuenta cada artículo: por unidad, kilo, caja o una medida tuya."
      acciones={<Boton variante="primario" icono={Plus} onClick={() => abrir()} className="max-sm:w-full">Nueva unidad</Boton>}>
      <AvisoError onReintentar={cargar}>{error}</AvisoError>

      <ListaConTabla
        filtros={(
          <>
            <Buscador valor={busqueda} onCambio={setBusqueda} placeholder="Buscar por nombre o código SUNAT" />
            <Pestanas valor={tipo} onCambio={setTipo} etiqueta="Tipo de unidad" opciones={[
              { valor: 'todas', nombre: 'Todas', cuenta: unidades.length },
              { valor: 'propias', nombre: 'Propias', cuenta: propias },
              { valor: 'sistema', nombre: 'Del sistema', cuenta: unidades.length - propias },
            ]} />
          </>
        )}
      >
        <TablaLista
          columnas={columnas}
          datos={filtradas}
          keyField="codunidad"
          cargando={cargando}
          buscando={Boolean(busqueda.trim())}
          vacio={(
            <Vacio icono={Ruler} titulo={tipo === 'propias' ? 'Aún no creas unidades propias' : 'No hay unidades'} detalle="Crea una si vendes por saco, six pack, metro lineal u otra medida que no esté en el sistema.">
              <Boton variante="primario" icono={Plus} onClick={() => abrir()}>Crear una unidad</Boton>
            </Vacio>
          )}
        />
      </ListaConTabla>

      <UnidadModal isOpen={formulario.abierto} unidad={formulario.unidad} codigosSunat={codigosSunat} onClose={cerrar} onGuardado={refrescarTodo} />
    </Pagina>
  );
};

export default UnidadesMedida;
