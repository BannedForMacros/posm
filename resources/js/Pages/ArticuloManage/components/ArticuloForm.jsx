// Formulario único de artículo: lo usan Crear/Editar artículo y "Nuevo producto" en Compras.
import React from 'react';
import { Boton, TextoError, claseInput } from '@/Components/kit/base';
import { MAX_CODIGO, etiquetaUnidad, limpiarCantidad, limpiarCodBarra, limpiarCodigo } from '../utils/articulo';

/** Campo con la firma de siempre (label, requerido). En código nuevo usa Campo del kit. */
export const Campo = ({ label, requerido, error, ayuda, children }) => (
  <label className="block min-w-0">
    <span className="text-sm font-medium text-slate-800">{label}{requerido && <span className="text-marca-700"> *</span>}</span>
    {children}
    {error ? <TextoError>{error}</TextoError> : ayuda ? <p className="mt-1.5 text-sm text-slate-600">{ayuda}</p> : null}
  </label>
);

const clase = claseInput;

/**
 * @param valores  objeto del artículo
 * @param onCambio (campo, valor) => void
 * @param errores  { campo: mensaje }
 * @param familias grupos de agruparFamilias()
 * @param codigoSugerido  siguiente código libre (placeholder)
 * @param modo     'crear' | 'editar'
 */
const ArticuloForm = ({
  valores,
  onCambio,
  errores = {},
  familias = [],
  unidades = [],
  cargandoUnidades = false,
  errorUnidades = '',
  onReintentarUnidades,
  cargandoFamilias = false,
  codigoSugerido = '',
  modo = 'crear',
  autoFocus = true,
}) => {
  const familiaSel = familias.find((f) => f.codfamilia === valores.codfamilia);
  const subfamilias = familiaSel?.subfamilias ?? [];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <Campo
        label="Código"
        error={errores.codigo}
        ayuda={
          modo === 'crear'
            ? codigoSugerido
              ? `Déjalo vacío para usar el correlativo ${codigoSugerido}, o escribe uno propio`
              : 'Vacío = correlativo automático · o escribe uno propio'
            : 'Letras, números y - _ . /'
        }
      >
        <input
          type="text"
          className={clase(errores.codigo, 'font-mono uppercase tracking-wide')}
          value={valores.codigo ?? ''}
          placeholder={codigoSugerido ? `Correlativo: ${codigoSugerido}` : 'Automático'}
          maxLength={MAX_CODIGO}
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => onCambio('codigo', limpiarCodigo(e.target.value))}
          autoFocus={autoFocus && modo === 'crear'}
        />
      </Campo>

      <Campo label="Código de barras" error={errores.codbarra} ayuda="Opcional">
        <input
          type="text"
          inputMode="numeric"
          className={clase(errores.codbarra, 'font-mono')}
          value={valores.codbarra ?? ''}
          placeholder="Ej. 7750885012345"
          autoComplete="off"
          onChange={(e) => onCambio('codbarra', limpiarCodBarra(e.target.value))}
        />
      </Campo>

      <div className="sm:col-span-2">
        <Campo label="Nombre del artículo" requerido error={errores.nombrearticulo}>
          <input
            type="text"
            className={clase(errores.nombrearticulo)}
            value={valores.nombrearticulo ?? ''}
            placeholder="Ej. Arroz Costeño 750 g"
            maxLength={200}
            onChange={(e) => onCambio('nombrearticulo', e.target.value)}
            autoFocus={autoFocus && modo === 'editar'}
          />
        </Campo>
      </div>

      <div>
        <Campo label="Unidad de medida" requerido error={errores.codunidad}>
          <select
            className={clase(errores.codunidad || errorUnidades, 'bg-white')}
            value={valores.codunidad ?? ''}
            disabled={unidades.length === 0}
            onChange={(e) => onCambio('codunidad', e.target.value)}
          >
            {unidades.length === 0 && (
              <option value="">{cargandoUnidades ? 'Cargando…' : 'Sin unidades'}</option>
            )}
            {unidades.map((u) => (
              <option key={u.codunidad} value={u.codunidad}>{etiquetaUnidad(u)}</option>
            ))}
          </select>
        </Campo>
        {errorUnidades ? (
          <p className="mt-1 text-sm text-red-600" role="alert">
            {errorUnidades}{' '}
            <button type="button" className="font-semibold underline" onClick={onReintentarUnidades}>Reintentar</button>
          </p>
        ) : !errores.codunidad && (
          <p className="mt-1 text-xs text-gray-500">
            ¿Falta una?{' '}
            <a href="/unidades-medida" target="_blank" rel="noopener" className="font-medium text-marca-600 hover:underline">
              Administrar unidades
            </a>
          </p>
        )}
      </div>

      <div>
        <Campo label="Nombre corto" error={errores.nombrecorto} ayuda="Opcional · Para tickets (máx. 50)">
          <input
            type="text"
            className={clase(errores.nombrecorto)}
            value={valores.nombrecorto ?? ''}
            maxLength={50}
            onChange={(e) => onCambio('nombrecorto', e.target.value)}
          />
        </Campo>
      </div>

      <Campo
        label="Familia"
        error={errores.codfamilia}
        ayuda={
          !cargandoFamilias && familias.length === 0
            ? 'No hay familias aún. Créalas en el módulo Familias.'
            : 'Opcional'
        }
      >
        <select
          className={clase(errores.codfamilia, 'bg-white')}
          value={valores.codfamilia ?? ''}
          disabled={cargandoFamilias}
          onChange={(e) => {
            onCambio('codfamilia', e.target.value);
            onCambio('codsubfamilia', '');
          }}
        >
          <option value="">{cargandoFamilias ? 'Cargando familias…' : 'Sin familia'}</option>
          {familias.map((f) => (
            <option key={f.codfamilia} value={f.codfamilia}>{f.familia}</option>
          ))}
        </select>
      </Campo>

      <Campo
        label="Subfamilia"
        error={errores.codsubfamilia}
        ayuda={familiaSel && subfamilias.length === 0 ? 'Esta familia no tiene subfamilias.' : 'Opcional'}
      >
        <select
          className={clase(errores.codsubfamilia, 'bg-white')}
          value={valores.codsubfamilia ?? ''}
          disabled={!familiaSel || subfamilias.length === 0}
          onChange={(e) => onCambio('codsubfamilia', e.target.value)}
        >
          <option value="">{familiaSel ? 'Sin subfamilia' : 'Elige una familia primero'}</option>
          {subfamilias.map((s) => (
            <option key={s.code} value={s.code}>{s.label}</option>
          ))}
        </select>
      </Campo>

      <Campo label="Stock mínimo" error={errores.stockminimo} ayuda="0 o más">
        <input
          type="text"
          inputMode="decimal"
          className={clase(errores.stockminimo, 'text-right tabular-nums')}
          value={valores.stockminimo ?? ''}
          placeholder="0"
          onChange={(e) => onCambio('stockminimo', limpiarCantidad(e.target.value))}
        />
      </Campo>

      <Campo label="Stock máximo" error={errores.stockmaximo} ayuda="0 = sin límite">
        <input
          type="text"
          inputMode="decimal"
          className={clase(errores.stockmaximo, 'text-right tabular-nums')}
          value={valores.stockmaximo ?? ''}
          placeholder="0"
          onChange={(e) => onCambio('stockmaximo', limpiarCantidad(e.target.value))}
        />
      </Campo>

      {modo === 'editar' && (
        <Campo label="Estado" error={errores.estado}>
          <select
            className={clase(errores.estado, 'bg-white')}
            value={Number(valores.estado ?? 1)}
            onChange={(e) => onCambio('estado', Number(e.target.value))}
          >
            <option value={1}>Activo</option>
            <option value={0}>Inactivo</option>
          </select>
        </Campo>
      )}
    </div>
  );
};

export const PieFormulario = ({ onCancelar, onGuardar, guardando, textoGuardar = 'Guardar' }) => (
  <div className="mt-6 flex w-full flex-col-reverse gap-2 border-t border-slate-200 pt-4 sm:flex-row sm:justify-end">
    <Boton onClick={onCancelar} disabled={guardando}>Cancelar</Boton>
    <Boton type="submit" variante="primario" onClick={onGuardar} cargando={guardando}>{guardando ? 'Guardando' : textoGuardar}</Boton>
  </div>
);

export default ArticuloForm;
