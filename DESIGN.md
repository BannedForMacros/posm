# Diseño de POS.M

Sistema para puntos de venta de cualquier rubro. Es un producto de **Data Business** (dbperu.com) y usa su identidad:
azul `#1652A8`, marino `#204078`, negro azulado `#0A1428`, plomos, blanco y el turquesa `#00C8A8` del guion de su logo.
Nunca naranja ni lenguaje de restaurante.

## Principio
La herramienta desaparece y queda la tarea: letra grande, contraste alto, una acción principal por pantalla y cero
adornos. La identidad está en tres cosas propias: las **etiquetas de góndola** (precio en `font-precio`), el **ticket**
(logo, papel dentado) y las **ilustraciones de producto** (`ilustracionDe(nombre, familia)`).

## Una sola fuente: `@/Components/kit`
`Pagina`, `ListaConTabla`, `Tabla`, `Tarjeta`, `Cifras`, `Modal`, `confirmar()`, `toast()`, `Boton`, `BotonIcono`, `Acciones`,
`Campo`, `claseInput`, `Buscador`, `Selector`, `Interruptor`, `Pestanas`, `Insignia`, `Aviso`, `AvisoError`, `Vacio`, `Esqueleto`,
`Entrada`, `Ilustracion`. Si falta algo, se agrega ahí; no se copian clases en la página.

## Tokens (tailwind.config.js)
- `marca-600` acción principal, selección y enlaces. `marca-50/100` fondos de selección. No decorar con azul.
- `acento-500` (turquesa) SOLO para vender y cobrar (`Boton variante="cobrar"`, texto `tinta-950`) y como guion de marca. Texto turquesa sobre
  blanco: `acento-700`. Verde y esmeralda son alias del turquesa. Nada de colores en hexadecimal en las páginas (en gráficas: `#1652a8`, `#b7d0f1`, `#00c8a8`).
- `tinta-950/900` menú, encabezado del POS y avisos. `lienzo` fondo de la app. Grises: `slate` (`gray` es alias).
- Estados: `Insignia tono="bien|alerta|mal|neutro|marca"`. Verde = abierto/cobrado, ámbar = atención, rojo = anulado/falta.
- Radios: `rounded-control` (10 px) en controles, `rounded-tarjeta` (14 px) en tarjetas, `rounded-2xl` en ventanas.
- Sombras: `shadow-tarjeta`, `shadow-flotante`. Tipografía: Sora en títulos (`font-titulo`, ya aplicada a h1-h3), Mulish en texto,
  Sofia Sans Condensed en precios; 15 px base, 14 px mínimo en texto secundario.

## Estructura de una pantalla
1. `<Pagina titulo descripcion acciones>`: título FUERA de la tarjeta; a lo más un botón `primario`, al final.
2. Lista: `<ListaConTabla filtros={<><Buscador/><Selector/></>} resumen="42 artículos">` + `<Tabla>` a todo el ancho de la tarjeta.
3. Acciones de fila: `<Acciones><BotonIcono/></Acciones>` a la derecha, sin columna titulada "Acciones", eliminar al final con `tono="peligro"`.
4. Montos y cantidades alineados a la derecha, `tabular-nums`. Dato principal en `font-semibold text-slate-950`; lo secundario debajo, en 14 px.
5. Formularios en `<Modal pie={botones}>`; campos en dos columnas desde `sm`. Errores junto al campo.
6. Siempre: cargando (esqueleto), vacío que enseña a empezar (con botón), error con Reintentar y celular (la tabla pasa a tarjetas).
7. Nada de columnas angostas centradas con vacío alrededor: usar el ancho.

## Texto
Español de Perú, tuteo, frases cortas. Los botones dicen lo que hacen ("Crear artículo", no "Guardar cambios de registro").
Fechas `23/12/2026`, horas `10:28 a. m.`, montos `S/ 1,234.50`. Nada en inglés. Sin "artículo(s)": singular o plural correcto.

## Prohibido
Encabezados de tabla negros, botones de colores por acción, rótulos en MAYÚSCULAS espaciadas, texto degradado, bordes de color a un lado,
vidrio esmerilado, `Swal`, spinners en medio del contenido, sombras de color.
