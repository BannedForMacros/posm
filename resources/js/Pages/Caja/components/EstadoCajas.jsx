// Al lado de "Abre tu turno": cómo está cada caja y con cuánto cerró la última vez.
import React from 'react';
import { LockKeyhole } from 'lucide-react';
import { Boton, Insignia, Tarjeta } from '@/Components/kit';
import { formatoSoles } from '@/Pages/Ventas/utils/venta';
import { cuando } from '../utils/caja';

/** @param turnos los del historial: si quien mira administra, puede cerrar desde aquí el que estorba */
const EstadoCajas = ({ cajas, turnos, administra, onCerrar }) => {
  const abiertas = cajas.filter((c) => c.ocupada_por).length;
  return (
    <Tarjeta titulo="Estado de las cajas" detalle={`${abiertas} de ${cajas.length} ${abiertas === 1 ? 'abierta' : 'abiertas'}`} sinRelleno>
      <ul className="divide-y divide-slate-100 border-t border-slate-100">
        {cajas.map((c) => {
          const turno = administra && turnos.find((t) => t.estado === 'abierto' && t.caja?.id === c.id && !t.es_mio);
          return (
            <li key={c.id} className="px-5 py-4">
              <div className="flex items-start justify-between gap-3">
                <p className="min-w-0 break-words text-base font-semibold text-slate-950">{c.nombre}</p>
                <Insignia tono={c.ocupada_por ? 'bien' : 'neutro'}>{c.ocupada_por ? 'Abierta' : 'Libre'}</Insignia>
              </div>
              <dl className="mt-2 space-y-1.5">
                {c.ocupada_por && (
                  <div className="flex justify-between gap-4"><dt className="text-slate-600">La tiene</dt><dd className="text-right text-slate-950">{c.ocupada_por}<span className="block text-sm text-slate-600">Desde {cuando(c.ocupada_desde)}</span></dd></div>
                )}
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-600">Último cierre</dt>
                  <dd className="text-right">
                    {c.ultimo_cierre ? (
                      <><span className="font-semibold tabular-nums text-slate-950">{formatoSoles(c.ultimo_cierre.contado)}</span><span className="block text-sm text-slate-600">{c.ultimo_cierre.cajero && `${c.ultimo_cierre.cajero}, `}{cuando(c.ultimo_cierre.cerrado_en)}</span></>
                    ) : <span className="text-slate-600">Todavía ninguno</span>}
                  </dd>
                </div>
              </dl>
              {turno && <Boton tamano="sm" icono={LockKeyhole} className="mt-3" onClick={() => onCerrar(turno)}>Cerrar el turno de {turno.cajero}</Boton>}
            </li>
          );
        })}
      </ul>
    </Tarjeta>
  );
};

export default EstadoCajas;
