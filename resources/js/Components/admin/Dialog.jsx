// Compatibilidad: ventana del kit con la firma anterior.
import React from 'react';
import Modal from '@/Components/kit/Modal';

const ANCHO = { md: 'md', lg: 'lg', xl: 'xl' };
const Dialog = ({ open, onClose, title, description, children, footer, size = 'md' }) => (
  <Modal abierto={open} onCerrar={onClose} titulo={title} detalle={description} pie={footer} ancho={ANCHO[size]}>{children}</Modal>
);
export default Dialog;
