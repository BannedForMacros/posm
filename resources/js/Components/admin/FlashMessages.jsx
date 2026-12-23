// Pasa los mensajes flash de Laravel a los avisos del kit.
import { useEffect } from 'react';
import { usePage } from '@inertiajs/react';
import { toast } from '@/Components/kit/mensajes';

export default function FlashMessages() {
  const { flash } = usePage().props;
  useEffect(() => {
    if (flash?.success) toast(flash.success);
    if (flash?.error) toast(flash.error, 'error');
  }, [flash]);
  return null;
}
