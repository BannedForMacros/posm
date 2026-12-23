// PIN de quien administra: autoriza en la caja lo que la cajera no puede hacer sola.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { KeyRound } from 'lucide-react';
import { AvisoError, Boton, Campo, Esqueleto, Insignia, Modal, Tarjeta, claseInput, toast } from '@/Components/kit';
import { conMouse, pedir } from '@/Pages/Caja/utils/caja';

const VACIO = { pin: '', repetir: '', password: '' };

const FormularioPin = ({ cambiar, onGuardado, onGuardando }) => {
  const [v, setV] = useState(VACIO);
  const [errores, setErrores] = useState({});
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
    onGuardando(true);
    const r = await pedir('/api/mi-pin', { metodo: 'PUT', cuerpo: { pin: v.pin, password: v.password } });
    enviando.current = false;
    onGuardando(false);
    if (r.ok) { onGuardado(r.data); return; }
    const { pin, password } = r.errores;
    setErrores(pin || password ? { pin, password } : { general: r.mensaje });
  };

  const casilla = (campo, extra = {}) => (
    <input type="password" inputMode="numeric" autoComplete="off" maxLength={6} value={v[campo]} aria-invalid={Boolean(errores[campo])}
      className={claseInput(errores[campo], 'text-center text-xl tracking-[0.4em] tabular-nums')} onChange={(e) => poner(campo, e.target.value.replace(/\D/g, ''))} {...extra} />
  );

  return (
    <form id="form-pin" onSubmit={guardar} noValidate className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta={cambiar ? 'PIN nuevo' : 'PIN'} error={errores.pin} ayuda="De 4 a 6 números, difíciles de adivinar.">{casilla('pin', { autoFocus: conMouse() })}</Campo>
        <Campo etiqueta="Repite el PIN" error={errores.repetir}>{casilla('repetir')}</Campo>
      </div>
      <Campo etiqueta="Tu contraseña" error={errores.password} ayuda="La que usas para ingresar al sistema. Así nadie más cambia tu PIN.">
        <input type="password" autoComplete="current-password" value={v.password} aria-invalid={Boolean(errores.password)} className={claseInput(errores.password)} onChange={(e) => poner('password', e.target.value)} />
      </Campo>
      <AvisoError>{errores.general}</AvisoError>
    </form>
  );
};

const PinAdministrador = () => {
  const [estado, setEstado] = useState(null); // { aplica, tiene_pin }
  const [error, setError] = useState('');
  const [abierto, setAbierto] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const cargar = useCallback(async () => {
    const r = await pedir('/api/mi-pin');
    setError(r.ok ? '' : 'No se pudo consultar tu PIN.');
    if (r.ok) setEstado(r.data);
  }, []);
  useEffect(() => { cargar(); }, [cargar]);

  if (error) return <AvisoError onReintentar={cargar}>{error}</AvisoError>;
  if (!estado) return <Esqueleto className="h-52 rounded-tarjeta" />;

  return (
    <Tarjeta titulo="Tu PIN de administrador" acciones={estado.aplica && <Insignia tono={estado.tiene_pin ? 'bien' : 'alerta'}>{estado.tiene_pin ? 'Creado' : 'Falta crearlo'}</Insignia>}>
      {estado.aplica ? (
        <>
          <p className="text-slate-700">Lo escribes en la caja cuando la cajera necesita tu permiso: un descuento mayor al permitido, cambiar un precio, vender al crédito sin límite aprobado, anular o devolver.</p>
          <p className="mt-2 text-sm text-slate-600">{estado.tiene_pin ? 'No lo compartas: lo que se autorice con él queda a tu nombre.' : 'Sin un PIN no podrás autorizar en la caja de otra persona.'}</p>
          <Boton variante={estado.tiene_pin ? 'borde' : 'oscuro'} icono={KeyRound} className="mt-4 w-full" onClick={() => setAbierto(true)}>{estado.tiene_pin ? 'Cambiar PIN' : 'Crear PIN'}</Boton>
        </>
      ) : (
        <p className="text-slate-700">No te corresponde un PIN: entraste como superadministrador y no eres parte de esta empresa. Cada administrador de la empresa crea el suyo aquí, con su propia cuenta.</p>
      )}

      <Modal abierto={abierto} onCerrar={() => setAbierto(false)} bloqueado={guardando} titulo={estado.tiene_pin ? 'Cambiar tu PIN' : 'Crear tu PIN'} pie={(
        <>
          <Boton onClick={() => setAbierto(false)} disabled={guardando}>Cancelar</Boton>
          <Boton type="submit" form="form-pin" variante="primario" cargando={guardando}>Guardar PIN</Boton>
        </>
      )}>
        <FormularioPin cambiar={estado.tiene_pin} onGuardando={setGuardando} onGuardado={(r) => { setAbierto(false); setEstado(r); toast(r.message); }} />
      </Modal>
    </Tarjeta>
  );
};

export default PinAdministrador;
