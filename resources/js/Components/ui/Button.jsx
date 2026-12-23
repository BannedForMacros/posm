// Compatibilidad: usa el botón del kit. En código nuevo importa Boton desde '@/Components/kit'.
import React from 'react';
import { Boton } from '@/Components/kit/base';

const VARIANTE = { primary: 'primario', info: 'primario', success: 'primario', secondary: 'borde', outline: 'borde', warning: 'borde', danger: 'peligro' };

export const Button = ({ variant = 'primary', size = 'md', isLoading = false, icon, type = 'submit', ...props }) => (
  <Boton variante={VARIANTE[variant]} tamano={size} cargando={isLoading} icono={icon} type={type} {...props} />
);
