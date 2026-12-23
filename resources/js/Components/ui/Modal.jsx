// Compatibilidad: usa la ventana del kit. En código nuevo importa Modal desde '@/Components/kit'.
import React from 'react';
import KitModal from '@/Components/kit/Modal';

const Modal = ({ isOpen, onClose, title, children, size, ...props }) => (
  <KitModal abierto={isOpen} onCerrar={onClose} titulo={title} ancho={size === 'large' ? 'xl' : 'md'} {...props}>{children}</KitModal>
);
export default Modal;
