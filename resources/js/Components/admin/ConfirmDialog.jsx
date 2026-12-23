// Compatibilidad: confirmación del kit con la firma anterior.
import React from 'react';
import { Confirmar } from '@/Components/kit/Modal';

const ConfirmDialog = ({ open, onClose, onConfirm, title = '¿Confirmar?', message, confirmLabel = 'Confirmar', processing = false, danger = true }) => (
  <Confirmar abierto={open} onCerrar={onClose} onConfirmar={onConfirm} titulo={title} confirmar={confirmLabel} cargando={processing} peligro={danger}>{message}</Confirmar>
);
export default ConfirmDialog;
