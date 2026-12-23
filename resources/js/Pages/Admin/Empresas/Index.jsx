import React, { useEffect, useState } from 'react';
import { router } from '@inertiajs/react';
import { Building2, LogIn, Pencil, Plus } from 'lucide-react';
import { Acciones, Boton, BotonIcono, Buscador, Selector, Vacio } from '@/Components/kit';
import { Estado, Identidad, Lista, PaginaAdmin, TarjetaFila, plural, useFiltros } from '../components/comunes';
import EmpresaFormModal from './components/EmpresaFormModal';

const detalle = (e) => `RUC ${e.ruc}${e.nombre !== e.razon_social ? ` · ${e.razon_social}` : ''}`;
const abrir = (e) => router.visit(`/admin/empresas/${e.id}`);

export default function EmpresasIndex({ empresas, filters }) {
  const { filtros, cambiar, cargando } = useFiltros('/admin/empresas', { search: filters.search ?? '', estado: filters.estado ?? 'todas' });
  const [ventana, setVentana] = useState(null); // null | {} (nueva) | empresa
  useEffect(() => { if (new URLSearchParams(window.location.search).get('nueva') === '1') setVentana({}); }, []);

  const acciones = (e) => (
    <>
      <BotonIcono icono={LogIn} etiqueta={e.estado ? `Entrar a ${e.nombre}` : 'Actívala para poder entrar'} disabled={!e.estado} onClick={() => router.post(`/empresa-activa/${e.id}`, { destino: 'dashboard' })} />
      <BotonIcono icono={Pencil} etiqueta={`Editar ${e.nombre}`} onClick={() => setVentana(e)} />
    </>
  );
  const columnas = [
    { name: 'Empresa', grow: 3, cell: (e) => <Identidad nombre={e.nombre} detalle={detalle(e)} href={`/admin/empresas/${e.id}`} /> },
    { name: 'Contacto', grow: 2, hide: 'lg', cell: (e) => (e.email || e.telefono ? <div className="min-w-0"><p className="truncate">{e.email || e.telefono}</p>{e.email && e.telefono && <p className="text-sm text-slate-600">{e.telefono}</p>}</div> : <span className="text-slate-500">Sin datos</span>) },
    { name: 'Tamaño', width: '150px', cell: (e) => <div className="tabular-nums leading-snug"><p>{plural(e.users_count, 'usuario', 'usuarios')}</p><p className="text-sm text-slate-600">{plural(e.sucursales_count, 'local', 'locales')}</p></div> },
    { name: 'Desde', width: '130px', hide: 'lg', selector: (e) => e.created_at },
    { name: 'Estado', width: '120px', cell: (e) => <Estado activo={e.estado} si="Activa" no="Inactiva" /> },
    { name: '', width: '120px', cell: (e) => <Acciones>{acciones(e)}</Acciones> },
  ];

  return (
    <PaginaAdmin titulo="Empresas" descripcion="Abre una para ver sus usuarios, sus locales y sus datos." acciones={<Boton variante="primario" icono={Plus} onClick={() => setVentana({})}>Nueva empresa</Boton>}>
      <Lista columnas={columnas} filas={empresas.data} pagina={empresas} cargando={cargando} onFila={abrir}
        resumen={plural(empresas.total, 'empresa', 'empresas')} buscando={Boolean(filters.search) || (filters.estado ?? 'todas') !== 'todas'}
        vacio={<Vacio icono={Building2} titulo="Aún no hay empresas" detalle="Crea la primera y luego agrégale usuarios y locales."><Boton variante="primario" icono={Plus} onClick={() => setVentana({})}>Nueva empresa</Boton></Vacio>}
        filtros={<><Buscador valor={filtros.search} onCambio={cambiar('search')} placeholder="Buscar por RUC o nombre" /><Selector aria-label="Estado" valor={filtros.estado} onCambio={cambiar('estado')} opciones={[{ valor: 'todas', nombre: 'Estado: todas' }, { valor: 'activas', nombre: 'Solo activas' }, { valor: 'inactivas', nombre: 'Solo inactivas' }]} className="w-full sm:w-auto" /></>}
        tarjeta={(e) => (
          <TarjetaFila identidad={<Identidad nombre={e.nombre} detalle={detalle(e)} href={`/admin/empresas/${e.id}`} />} estado={<Estado activo={e.estado} si="Activa" no="Inactiva" />} acciones={acciones(e)}>
            {plural(e.users_count, 'usuario', 'usuarios')}, {plural(e.sucursales_count, 'local', 'locales')}
          </TarjetaFila>
        )} />
      <EmpresaFormModal open={ventana !== null} onClose={() => setVentana(null)} empresa={ventana?.id ? ventana : null} />
    </PaginaAdmin>
  );
}
