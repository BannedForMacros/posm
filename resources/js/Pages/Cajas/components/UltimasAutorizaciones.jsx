// Lo último que alguien aprobó en la caja, con acceso al historial completo.
import React, { useCallback, useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { AvisoError, Boton, Esqueleto, Tarjeta, Vacio } from '@/Components/kit';
import { cuando, pedir } from '@/Pages/Caja/utils/caja';
import IconoTipo from './IconoTipo';

const UltimasAutorizaciones = ({ cuantas = 4 }) => {
  const [filas, setFilas] = useState(null);
  const [error, setError] = useState('');
  const cargar = useCallback(async () => {
    const r = await pedir('/api/autorizaciones?pagina=1');
    setError(r.ok ? '' : r.mensaje);
    if (r.ok) setFilas(r.data.autorizaciones);
  }, []);
  useEffect(() => { cargar(); }, [cargar]);

  return (
    <Tarjeta titulo="Últimas autorizaciones" detalle="Lo que la caja no podía hacer sola" sinRelleno>
      {error ? <div className="px-5 pb-5"><AvisoError onReintentar={cargar}>{error}</AvisoError></div>
        : !filas ? <div className="space-y-3 border-t border-slate-100 p-5" role="status" aria-label="Cargando autorizaciones">{[0, 1, 2].map((i) => <Esqueleto key={i} className="h-10" />)}</div>
          : filas.length === 0 ? <Vacio icono={ShieldCheck} titulo="Aún no se autorizó nada" className="py-8" /> : (
            <>
              <ul className="divide-y divide-slate-100 border-t border-slate-100">
                {filas.slice(0, cuantas).map((a) => (
                  <li key={a.id} className="flex items-start gap-3 px-5 py-3">
                    <IconoTipo tipo={a.tipo} />
                    <div className="min-w-0">
                      <p className="line-clamp-2 text-slate-950">{a.detalle}</p>
                      <p className="text-sm text-slate-600">{a.autoriza}, {cuando(a.fecha)}</p>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="border-t border-slate-100 p-3"><Boton href="/cajas/autorizaciones" className="w-full">Ver todas</Boton></div>
            </>
          )}
    </Tarjeta>
  );
};

export default UltimasAutorizaciones;
