import { useForm } from '@inertiajs/react';

/** `useForm` de Inertia, pero el error de un campo se quita en cuanto la persona lo corrige. */
export const useFormulario = (inicial) => {
  const form = useForm(inicial);
  const setData = (campo, valor) => {
    form.setData(campo, valor);
    // "Las contraseñas no son iguales" llega en `password`, pero se corrige en cualquiera de las dos.
    const clave = campo === 'password_confirmation' ? 'password' : campo;
    if (typeof campo === 'string' && (form.errors[campo] || form.errors[clave])) form.clearErrors(campo, clave);
  };
  return { ...form, setData };
};
export default useFormulario;
