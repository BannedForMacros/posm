// Compatibilidad: usa la ventana del kit. En código nuevo importa Modal desde '@/Components/kit'.
import React from 'react';
import KitModal from '@/Components/kit/Modal';

const ModalGrande = ({ isOpen, onClose, title, children, ...props }) => (
  <KitModal abierto={isOpen} onCerrar={onClose} titulo={title} ancho={'total'} {...props}>{children}</KitModal>
);
export default ModalGrande;
