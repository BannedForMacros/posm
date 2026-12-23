// PIN de quien administra: autoriza en la caja lo que la cajera no puede hacer sola.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { KeyRound } from 'lucide-react';
import Modal from '@/Components/ui/Modal';
import { cn } from '@/lib/utils';
import { Campo, PieFormulario } from '@/Pages/ArticuloManage/components/ArticuloForm';
import { toast } from '@/Pages/ArticuloManage/hooks/useArticulos';
import { AvisoError, Boton, FORMULARIO, claseInput } from '@/Pages/Caja/components/comunes';
import { conMouse, pedir } from '@/Pages/Caja/utils/caja';

const VACIO = { pin: '', repetir: '', password: '' };

const FormularioPin = ({ cambiar, onClose, onGuardado }) => {
  const [v, setV] = useState(VACIO);
  const [errores, setErrores] = useState({});
  const [guardando, setGuardando] = useState(false);
  const enviando = useRef(false);

  const poner = (campo, valor) => {
    setV((p) => ({ ...p, [campo]: valor }));
    setErrores((p) => ({ ...p, [campo]: undefined, general: undefined }));
  };

  const guardar = async (e) => {
    e?.preventDefault();
    if (enviando.current) return;
    const faltan = {};
    if (!/^\d{4,6}$/.test(v.pin)) faltan.pin = 'El PIN debe tener de 4 a 6 números.';
    else if (v.repetir !== v.pin) faltan.repetir = 'No coincide con el PIN de arriba.';
    if (!v.password) faltan.password = 'Escribe la contraseña con la que ingresas.';
    if (Object.keys(faltan).length) { setErrores(faltan); return; }
    enviando.current = true;
    setGuardando(true);
    const r = await pedir('/api/mi-pin', { metodo: 'PUT', cuerpo: { pin: v.pin, password: v.password } });
    enviando.current = false;
    setGuardando(false);
    if (r.ok) { onGuardado(r.data); return; }
    const { pin, password } = r.errores;
    setErrores(pin || password ? { pin, password } : { general: r.mensaje });
  };

  const casilla = (campo, extra = {}) => (
    <input type="password" inputMode="numeric" autoComplete="off" maxLength={6} value={v[campo]} aria-invalid={Boolean(errores[campo])}
      className={claseInput(errores[campo], 'text-center text-xl tracking-[0.4em] tabular-nums')} onChange={(e) => poner(campo, e.target.value.replace(/\D/g, ''))} {...extra} />
  );

  return (
    <form onSubmit={guardar} noValidate className={cn('space-y-4 p-1', FORMULARIO)}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo label={cambiar ? 'PIN nuevo' : 'PIN'} requerido error={errores.pin} ayuda="De 4 a 6 números, difíciles de adivinar.">{casilla('pin', { autoFocus: conMouse() })}</Campo>
        <Campo label="Repite el PIN" requerido error={errores.repetir}>{casilla('repetir')}</Campo>
      </div>
      <Campo label="Tu contraseña" requerido error={errores.password} ayuda="La que usas para ingresar al sistema. Así nadie más cambia tu PIN.">
        <input type="password" autoComplete="current-password" value={v.password} aria-invalid={Boolean(errores.password)} className={claseInput(errores.password)} onChange={(e) => poner('password', e.target.value)} />
      </Campo>
      <AvisoError>{errores.general}</AvisoError>
      <div className="pie"><PieFormulario onCancelar={onClose} onGuardar={guardar} guardando={guardando} textoGuardar="Guardar PIN" /></div>
    </form>
  );
};

const PinAdministrador = () => {
  const [estado, setEstado] = useState(null); // { aplica, tiene_pin }
  const [error, setError] = useState('');
  const [abierto, setAbierto] = useState(false);

  const cargar = useCallback(async () => {
    const r = await pedir('/api/mi-pin');
    setError(r.ok ? '' : 'No se pudo consultar tu PIN.');
    if (r.ok) setEstado(r.data);
  }, []);
  useEffect(() => { cargar(); }, [cargar]);

  if (error) return <AvisoError onReintentar={cargar}>{error}</AvisoError>;
  if (!estado) return <div className="h-28 rounded-xl bg-white shadow-sm motion-safe:animate-pulse" role="status" aria-label="Consultando tu PIN" />;

  return (
    <section className="flex flex-col gap-4 rounded-xl bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-6">
      <div className="min-w-0">
        <h2 className="text-lg font-semibold text-slate-950">Tu PIN de administrador</h2>
        {estado.aplica ? (
          <>
            <p className="mt-0.5 max-w-[80ch] text-[15px] text-slate-600">
              Lo escribes en la caja cuando la cajera necesita tu permiso: un descuento mayor al permitido, cambiar un precio, vender al crédito sin límite aprobado, anular o devolver. No lo compartas: lo que se autorice con él queda a tu nombre.
            </p>
            <p className={cn('mt-2 text-[15px] font-medium', estado.tiene_pin ? 'text-green-700' : 'text-amber-700')}>
              {estado.tiene_pin ? 'Ya tienes un PIN.' : 'Aún no tienes PIN: no podrás autorizar en la caja de otra persona.'}
            </p>
          </>
        ) : (
          <p className="mt-0.5 max-w-[80ch] text-[15px] text-slate-600">No te corresponde un PIN: entraste como superadministrador y no eres parte de esta empresa. Cada administrador de la empresa crea el suyo aquí, con su propia cuenta.</p>
        )}
      </div>
      {estado.aplica && <Boton variante={estado.tiene_pin ? 'borde' : 'primario'} icono={KeyRound} className="shrink-0" onClick={() => setAbierto(true)}>{estado.tiene_pin ? 'Cambiar PIN' : 'Crear PIN'}</Boton>}

      <Modal isOpen={abierto} onClose={() => setAbierto(false)} title={estado.tiene_pin ? 'Cambiar tu PIN' : 'Crear tu PIN'}>
        <FormularioPin cambiar={estado.tiene_pin} onClose={() => setAbierto(false)} onGuardado={(r) => { setAbierto(false); setEstado(r); toast(r.message); }} />
      </Modal>
    </section>
  );
};

export default PinAdministrador;
