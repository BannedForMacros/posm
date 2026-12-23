// Compatibilidad: usa BotonIcono del kit. En código nuevo impórtalo desde '@/Components/kit'.
import React from 'react';
import { Boton, BotonIcono } from '@/Components/kit/base';

const IconButton = ({ icon, label, variant = 'default', size, className, ...props }) => (variant === 'primary'
  ? <Boton variante="primario" icono={icon} className={className} {...props}>{label}</Boton>
  : <BotonIcono icono={icon} etiqueta={label} tono={variant === 'danger' ? 'peligro' : 'normal'} className={className} {...props} />);
export default IconButton;
