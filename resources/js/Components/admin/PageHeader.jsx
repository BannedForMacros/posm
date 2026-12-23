// Compatibilidad: encabezado del kit con la firma anterior.
import React from 'react';
import { EncabezadoPagina } from '@/Components/kit/Pagina';

const PageHeader = ({ title, description, actions, className }) => <EncabezadoPagina titulo={title} descripcion={description} acciones={actions} className={className} />;
export default PageHeader;
