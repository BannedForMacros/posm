import React from 'react';
import { Link } from '@inertiajs/react';
import { ChevronRight, Plus, UserPlus } from 'lucide-react';
import { Boton, Cifras, Insignia, Tarjeta, foco } from '@/Components/kit';
import { cn } from '@/lib/utils';
import { Estado, Identidad, PaginaAdmin, plural } from './components/comunes';

const VerTodo = ({ href, children }) => <Link href={href} className={cn('inline-flex min-h-[36px] items-center gap-1 rounded-lg text-sm font-semibold text-marca-700 hover:underline', foco)}>{children}<ChevronRight className="h-4 w-4" aria-hidden="true" /></Link>;
const Nada = ({ children }) => <p className="border-t border-slate-200 px-5 py-10 text-center text-slate-600">{children}</p>;
const inactivos = (total, activos, uno, varios, todos) => (total - activos > 0 ? plural(total - activos, uno, varios) : todos);

const acceso = (u) => {
  if (u.is_superadmin) return <Insignia tono="marca">Superadministrador</Insignia>;
  if (!u.empresas.length) return <Insignia tono="alerta">Sin empresa</Insignia>;
  return <span className="block truncate text-sm sm:max-w-[180px] sm:text-right text-slate-600">{u.empresas.length === 1 ? u.empresas[0].nombre : `${u.empresas.length} empresas`}</span>;
};

export default function Dashboard({ stats, empresasRecientes, usuariosRecientes, topEmpresas }) {
  const mayor = Math.max(...topEmpresas.map((e) => e.users_count), 1);
  return (
    <PaginaAdmin titulo="Resumen" descripcion="Todas las empresas que usan POS.M, sus usuarios y sus locales."
      acciones={<><Boton href="/admin/usuarios?nuevo=1" icono={UserPlus}>Nuevo usuario</Boton><Boton href="/admin/empresas?nueva=1" variante="primario" icono={Plus}>Nueva empresa</Boton></>}>
      <Cifras cifras={[
        { nombre: 'Empresas activas', valor: stats.empresas_activas, nota: inactivos(stats.empresas, stats.empresas_activas, 'inactiva', 'inactivas', 'Ninguna inactiva') },
        { nombre: 'Usuarios activos', valor: stats.usuarios_activos, nota: inactivos(stats.usuarios, stats.usuarios_activos, 'inactivo', 'inactivos', 'Ninguno inactivo') },
        { nombre: 'Locales', valor: stats.locales, nota: 'En todas las empresas' },
        { nombre: 'Accesos a empresas', valor: stats.membresias, nota: plural(stats.superadmins, 'superadministrador', 'superadministradores') },
      ]} />
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div className="space-y-5">
          <Tarjeta titulo="Últimas empresas" acciones={<VerTodo href="/admin/empresas">Ver todas</VerTodo>} sinRelleno className="overflow-hidden">
            {empresasRecientes.length === 0 ? <Nada>Aún no hay empresas. Crea la primera para agregarle usuarios y locales.</Nada> : (
              <ul className="divide-y divide-slate-200 border-t border-slate-200">
                {empresasRecientes.map((e) => (
                  <li key={e.id}>
                    <Link href={`/admin/empresas/${e.id}`} className={cn('flex items-center gap-4 px-5 py-2.5 transition-colors duration-150 hover:bg-marca-50/60 focus-visible:ring-inset', foco)}>
                      <div className="min-w-0 flex-1"><Identidad nombre={e.nombre} detalle={`RUC ${e.ruc}`} /></div>
                      <div className="hidden text-right text-sm leading-5 text-slate-600 sm:block"><p className="tabular-nums">{plural(e.users_count, 'usuario', 'usuarios')}, {plural(e.sucursales_count, 'local', 'locales')}</p><p className="tabular-nums">Desde el {e.created_at}</p></div>
                      <Estado activo={e.estado} si="Activa" no="Inactiva" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Tarjeta>
          {topEmpresas.length > 1 && (
            <Tarjeta titulo="Empresas con más usuarios">
              <ul className="space-y-3">
                {topEmpresas.map((e) => (
                  <li key={e.id} className="grid grid-cols-[minmax(0,11rem)_1fr_2rem] items-center gap-4 sm:grid-cols-[minmax(0,16rem)_1fr_2rem]">
                    <Link href={`/admin/empresas/${e.id}`} className="truncate text-slate-800 hover:text-marca-700 hover:underline">{e.nombre}</Link>
                    <span className="h-2.5 overflow-hidden rounded-full bg-slate-100" aria-hidden="true"><span className="block h-full rounded-full bg-marca-600" style={{ width: `${(e.users_count / mayor) * 100}%` }} /></span>
                    <span className="text-right font-semibold tabular-nums text-slate-950">{e.users_count}</span>
                  </li>
                ))}
              </ul>
            </Tarjeta>
          )}
        </div>
        <Tarjeta titulo="Últimos usuarios" acciones={<VerTodo href="/admin/usuarios">Ver todos</VerTodo>} sinRelleno className="overflow-hidden">
          {usuariosRecientes.length === 0 ? <Nada>Aún no hay usuarios.</Nada> : (
            <ul className="divide-y divide-slate-200 border-t border-slate-200">
              {usuariosRecientes.map((u) => (
                <li key={u.id} className="px-5 py-2.5 sm:flex sm:items-center sm:justify-between sm:gap-4">
                  <div className="min-w-0 flex-1"><Identidad persona nombre={u.name} detalle={u.email} /></div>
                  <div className="pl-[52px] sm:pl-0">{u.activo ? acceso(u) : <Estado activo={false} />}</div>
                </li>
              ))}
            </ul>
          )}
        </Tarjeta>
      </div>
    </PaginaAdmin>
  );
}
