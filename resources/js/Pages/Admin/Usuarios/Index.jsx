import React, { useEffect, useState } from 'react';
import { router, usePage } from '@inertiajs/react';
import { Pencil, Power, Trash2, UserPlus, Users } from 'lucide-react';
import { Acciones, Boton, BotonIcono, Buscador, Insignia, Selector, Vacio, confirmar } from '@/Components/kit';
import { Estado, Identidad, Lista, PaginaAdmin, TarjetaFila, ROLES, plural, useFiltros } from '../components/comunes';
import UsuarioFormModal from './components/UsuarioFormModal';

const quieto = { preserveScroll: true };

/** Dónde trabaja y con qué rol: la empresa y el rol van juntos porque cambian de una a otra. */
const Accesos = ({ usuario }) => {
  if (usuario.is_superadmin) return <Insignia tono="marca">Superadministrador</Insignia>;
  if (!usuario.empresas.length) return <Insignia tono="alerta">Sin empresa</Insignia>;
  const [primera, ...resto] = usuario.empresas;
  return (
    <div className="min-w-0 leading-snug" title={usuario.empresas.map((e) => `${e.nombre}: ${ROLES[e.rol] ?? e.rol}`).join('\n')}>
      <p className="break-words text-slate-950 md:truncate">{primera.nombre}</p>
      <p className="text-sm text-slate-600">{ROLES[primera.rol] ?? primera.rol}{!primera.activo && ' (acceso inactivo)'}{resto.length > 0 && ` y ${plural(resto.length, 'empresa más', 'empresas más')}`}</p>
    </div>
  );
};

export default function UsuariosIndex({ usuarios, empresas, filters }) {
  const yo = Number(usePage().props.auth?.user?.id);
  const { filtros, cambiar, cargando } = useFiltros('/admin/usuarios', { search: filters.search ?? '', rol: filters.rol ?? 'todos', estado: filters.estado ?? 'todos' });
  const [ventana, setVentana] = useState(null); // null | {} (nuevo) | usuario
  useEffect(() => { if (new URLSearchParams(window.location.search).get('nuevo') === '1') setVentana({}); }, []);

  const cambiarEstado = async (u) => {
    if (u.activo && !(await confirmar({ titulo: `¿Desactivar a ${u.name}?`, texto: 'No podrá iniciar sesión hasta que lo actives de nuevo.', confirmar: 'Desactivar' }))) return;
    router.patch(`/admin/usuarios/${u.id}/estado`, {}, quieto);
  };
  const eliminar = async (u) => {
    if (await confirmar({ titulo: `¿Eliminar a ${u.name}?`, texto: 'Se borra su usuario y su acceso a todas las empresas. No se puede deshacer. Si solo quieres que no entre, desactívalo.' })) router.delete(`/admin/usuarios/${u.id}`, quieto);
  };
  const acciones = (u) => (
    <>
      <BotonIcono icono={Pencil} etiqueta={`Editar a ${u.name}`} onClick={() => setVentana(u)} />
      <BotonIcono icono={Power} etiqueta={`${u.activo ? 'Desactivar' : 'Activar'} a ${u.name}`} disabled={u.id === yo} onClick={() => cambiarEstado(u)} />
      <BotonIcono icono={Trash2} etiqueta={`Eliminar a ${u.name}`} tono="peligro" disabled={u.id === yo} onClick={() => eliminar(u)} />
    </>
  );
  const nombre = (u) => (u.id === yo ? `${u.name} (tú)` : u.name);
  const columnas = [
    { name: 'Usuario', grow: 3, cell: (u) => <Identidad persona nombre={nombre(u)} detalle={u.email} /> },
    { name: 'Empresa y rol', grow: 2, cell: (u) => <Accesos usuario={u} /> },
    { name: 'Estado', width: '130px', cell: (u) => <Estado activo={u.activo} /> },
    { name: 'Desde', width: '130px', hide: 'lg', selector: (u) => u.created_at },
    { name: '', width: '165px', cell: (u) => <Acciones>{acciones(u)}</Acciones> },
  ];

  return (
    <PaginaAdmin titulo="Usuarios" descripcion="Quién puede ingresar, a qué empresas entra y con qué rol." acciones={<Boton variante="primario" icono={UserPlus} onClick={() => setVentana({})}>Nuevo usuario</Boton>}>
      <Lista columnas={columnas} filas={usuarios.data} pagina={usuarios} cargando={cargando}
        resumen={plural(usuarios.total, 'usuario', 'usuarios')} buscando={Boolean(filters.search) || (filters.rol ?? 'todos') !== 'todos' || (filters.estado ?? 'todos') !== 'todos'}
        vacio={<Vacio icono={Users} titulo="Aún no hay usuarios" detalle="Crea el primero y dile a qué empresa entra."><Boton variante="primario" icono={UserPlus} onClick={() => setVentana({})}>Nuevo usuario</Boton></Vacio>}
        filtros={(
          <>
            <Buscador valor={filtros.search} onCambio={cambiar('search')} placeholder="Buscar por nombre o correo" />
            <Selector aria-label="Tipo de usuario" valor={filtros.rol} onCambio={cambiar('rol')} opciones={[{ valor: 'todos', nombre: 'Todos los tipos' }, { valor: 'usuario', nombre: 'De empresa' }, { valor: 'superadmin', nombre: 'Superadministradores' }]} className="min-w-0 flex-1 sm:flex-none" />
            <Selector aria-label="Estado" valor={filtros.estado} onCambio={cambiar('estado')} opciones={[{ valor: 'todos', nombre: 'Estado: todos' }, { valor: 'activos', nombre: 'Solo activos' }, { valor: 'inactivos', nombre: 'Solo inactivos' }]} className="min-w-0 flex-1 sm:flex-none" />
          </>
        )}
        tarjeta={(u) => <TarjetaFila identidad={<Identidad persona nombre={nombre(u)} detalle={u.email} />} estado={<Estado activo={u.activo} />} acciones={acciones(u)}><Accesos usuario={u} /></TarjetaFila>} />
      <UsuarioFormModal open={ventana !== null} onClose={() => setVentana(null)} usuario={ventana?.id ? ventana : null} empresas={empresas} />
    </PaginaAdmin>
  );
}
