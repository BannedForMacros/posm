// Listas del panel de administración (paginadas por el servidor), con las piezas del kit.
import React from 'react';
import { Link } from '@inertiajs/react';
import { Inbox } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Buscador, Insignia, Vacio, claseTarjeta, foco } from '@/Components/kit/base';

export const SearchInput = ({ value, onChange, placeholder, className }) => <Buscador valor={value} onCambio={onChange} placeholder={placeholder} className={className} />;

export const StatusBadge = ({ active, activeLabel = 'Activo', inactiveLabel = 'Inactivo' }) => <Insignia tono={active ? 'bien' : 'neutro'}>{active ? activeLabel : inactiveLabel}</Insignia>;

export const RoleBadge = ({ rol, fallback = 'Sin rol' }) => (rol
  ? <Insignia punto={false} tono={rol === 'operador' ? 'neutro' : 'marca'} className="capitalize">{rol === 'admin' ? 'Administrador' : rol}</Insignia>
  : <span className="text-sm text-slate-500">{fallback}</span>);

export const EmptyState = ({ icon = Inbox, title = 'Sin registros', description }) => <Vacio icono={icon} titulo={title} detalle={description} />;

export function DataTable({
  columns,
  rows = [],
  loading = false,
  emptyTitle,
  emptyDescription,
  emptyIcon,
}) {
  return (
    <div className={cn(claseTarjeta, 'overflow-hidden')}>
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-[15px]">
          <thead className="bg-[#f6f8fb]">
            <tr>
              {columns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  className={cn(
                    'whitespace-nowrap px-5 py-3 text-left text-sm font-semibold text-slate-600',
                    column.headerClassName,
                  )}
                >
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading &&
              Array.from({ length: 4 }).map((_, index) => (
                <tr key={`skeleton-${index}`} className="animate-pulse">
                  {columns.map((column) => (
                    <td key={column.key} className="px-4 py-4">
                      <div className="h-3 rounded bg-slate-100" />
                    </td>
                  ))}
                </tr>
              ))}

            {!loading && rows.length === 0 && (
              <tr>
                <td colSpan={columns.length}>
                  <EmptyState
                    icon={emptyIcon}
                    title={emptyTitle}
                    description={emptyDescription}
                  />
                </td>
              </tr>
            )}

            {!loading &&
              rows.map((row) => (
                <tr key={row.id} className="transition hover:bg-[#f5f8ff]">
                  {columns.map((column) => (
                    <td
                      key={column.key}
                      className={cn('px-5 py-3 align-middle text-slate-800', column.className)}
                    >
                      {column.render ? column.render(row) : row[column.key]}
                    </td>
                  ))}
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function pageLabel(label) {
  if (label.includes('Previous')) return 'Anterior';
  if (label.includes('Next')) return 'Siguiente';
  return label;
}

export function Pagination({ paginator }) {
  if (!paginator || !paginator.links || paginator.last_page <= 1) {
    return null;
  }

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-slate-600">
        Mostrando <span className="font-medium text-slate-700">{paginator.from ?? 0}</span> a{' '}
        <span className="font-medium text-slate-700">{paginator.to ?? 0}</span> de{' '}
        <span className="font-medium text-slate-700">{paginator.total}</span> registros
      </p>

      <nav className="flex flex-wrap items-center gap-1" aria-label="Paginación">
        {paginator.links.map((link, index) => {
          const label = pageLabel(link.label);
          const isEdge = index === 0 || index === paginator.links.length - 1;

          if (!link.url) {
            return (
              <span
                key={`${label}-${index}`}
                className="rounded-lg px-3 py-1.5 text-sm text-slate-400"
              >
                {label}
              </span>
            );
          }

          return (
            <Link
              key={`${label}-${index}`}
              href={link.url}
              preserveScroll
              preserveState
              className={cn(
                'rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                link.active
                  ? 'bg-marca-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100',
                isEdge && 'px-2.5', foco,
              )}
            >
              {label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
