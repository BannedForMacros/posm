import React from 'react';
import { Insignia } from '@/Components/kit/base';

const EstadoIndicador = ({ estado }) => <Insignia tono={Number(estado) === 1 ? 'bien' : 'neutro'}>{Number(estado) === 1 ? 'Activo' : 'Inactivo'}</Insignia>;
export default EstadoIndicador;
