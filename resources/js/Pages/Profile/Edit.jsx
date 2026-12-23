import React from 'react';
import { usePage } from '@inertiajs/react';
import { Store } from 'lucide-react';
import { Insignia, Pagina, Tarjeta } from '@/Components/kit';
import DeleteUserForm from './Partials/DeleteUserForm';
import UpdatePasswordForm from './Partials/UpdatePasswordForm';
import UpdateProfileInformationForm from './Partials/UpdateProfileInformationForm';

const ROLES = { admin: 'Administrador', operador: 'Operador' };

/** Dónde entra y con qué rol. Un superadministrador entra a todas: basta decirlo. */
const MisEmpresas = () => {
  const { auth, empresaActual } = usePage().props;
  const empresas = auth?.empresas ?? [];
  return (
    <Tarjeta titulo="Tus empresas" sinRelleno className="overflow-hidden">
      {auth?.user?.is_superadmin || !empresas.length
        ? <p className="border-t border-slate-200 px-5 py-4 text-slate-600">{auth?.user?.is_superadmin ? 'Eres superadministrador: entras a todas las empresas.' : 'Todavía no te agregan a ninguna empresa.'}</p>
        : (
          <ul className="divide-y divide-slate-200 border-t border-slate-200">
            {empresas.map((e) => (
              <li key={e.id} className="flex items-center gap-3 px-5 py-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-control bg-marca-50 text-marca-700"><Store className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                <div className="min-w-0 flex-1"><p className="truncate font-semibold text-slate-950">{e.nombre}</p><p className="text-sm tabular-nums text-slate-600">{ROLES[e.rol] ?? 'Sin rol'} · RUC {e.ruc}</p></div>
                {empresaActual?.id === e.id && <Insignia tono="marca">Aquí estás</Insignia>}
              </li>
            ))}
          </ul>
        )}
    </Tarjeta>
  );
};

export default function Edit({ mustVerifyEmail, status }) {
  return (
    <Pagina titulo="Mi perfil" descripcion="Tus datos y tu contraseña para ingresar.">
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <div className="space-y-5">
          <UpdateProfileInformationForm mustVerifyEmail={mustVerifyEmail} status={status} />
          <MisEmpresas />
        </div>
        <UpdatePasswordForm />
      </div>
      <DeleteUserForm />
    </Pagina>
  );
}
