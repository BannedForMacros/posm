// Ilustraciones propias de productos, en los tonos de la marca. Se usan en la portada y donde un
// artículo aún no tiene foto: `ilustracionDe(nombre, familia)` elige la más parecida.
import React from 'react';

const A = '#1652a8', B = '#86b0e6', C = '#d3e3f7', N = '#0f172a', T = '#00c8a8', G = '#94a3b8', L = '#e2e8f0', W = '#ffffff';
const r = (x, y, w, h, f, rx = 0) => <rect x={x} y={y} width={w} height={h} rx={rx} fill={f} />;
const c = (x, y, rad, f) => <circle cx={x} cy={y} r={rad} fill={f} />;
const p = (d, f) => <path d={d} fill={f} />;
const t = (d, s, w = 2.5) => <path d={d} fill="none" stroke={s} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />;

const DIBUJOS = {
  botella: <>{r(27, 5, 10, 6, N, 1.5)}{p('M28 11h8v7c0 3 6 5 6 12v24a5 5 0 0 1-5 5H27a5 5 0 0 1-5-5V30c0-7 6-9 6-12z', A)}{r(22, 33, 20, 14, W)}{r(25, 37, 14, 2.5, A)}{r(25, 42, 9, 2, T)}{p('M26 31c0-5 4-7 5-10', 'none')}</>,
  aceite: <>{r(34, 5, 9, 6, N, 1.5)}{p('M35 11h7v6l3 5v32a5 5 0 0 1-5 5H24a5 5 0 0 1-5-5V28c0-6 5-9 11-10l5-2z', B)}{p('M23 30c0-4 4-6 8-6v8h-8z', W)}{r(19, 37, 26, 14, A)}{c(32, 44, 4.5, T)}</>,
  lata: <>{p('M19 12h26l2 5H17z', G)}{r(17, 17, 30, 33, A)}{p('M17 50h30l-2 5H19z', G)}{p('M17 40 47 24v12L17 52z', W)}{r(17, 17, 5, 33, T)}{t('M29 12c0-3 6-3 6 0', N, 2)}</>,
  conserva: <>{r(13, 20, 38, 30, A)}{r(12, 16, 40, 6, G, 3)}{r(12, 48, 40, 6, G, 3)}{r(13, 27, 38, 16, W)}{p('M20 35c5-6 14-6 18 0-4 6-13 6-18 0zm18 0 6-4v8z', N)}</>,
  caja: <>{r(16, 9, 27, 47, A, 2)}{p('M43 9l6 4v41l-6 2z', N)}{r(16, 9, 27, 12, T, 2)}{c(29.5, 38, 9, W)}{p('M21 42h17a9 9 0 0 1-17 0z', B)}{r(20, 13, 15, 3.5, N, 1.5)}</>,
  empaque: <>{p('M15 10h34l-2 5 2 34-2 5 2 2H15l2-2-2-5 2-34z', A)}{p('M15 10h34l-1.5 4h-31zM16 52h32l1 4H15z', B)}{c(32, 34, 10, W)}{c(32, 34, 6.5, T)}{c(32, 34, 2, W)}</>,
  saco: <>{p('M19 9h26l-2 7c5 5 6 12 6 22 0 14-3 18-6 18H21c-3 0-6-4-6-18 0-10 1-17 6-22z', L)}{r(20, 14, 24, 3.5, T, 1.5)}{r(15.5, 29, 33, 16, A)}{r(22, 33, 20, 3, W, 1.5)}{r(26, 39, 12, 2.5, B, 1)}</>,
  leche: <>{p('M20 18l5-9h14l5 9v38H20z', W)}{p('M20 18l5-9h14l5 9z', B)}{r(24, 5, 16, 5, T, 1)}{p('M20 34c5-4 8 4 13 0s7-2 11 0v22H20z', A)}{r(25, 23, 14, 3, N, 1.5)}{t('M20 18h24v38H20z', C, 1.5)}</>,
  frasco: <>{r(20, 9, 24, 8, N, 2)}{p('M21 17h22c4 3 5 6 5 10v22a6 6 0 0 1-6 6H22a6 6 0 0 1-6-6V27c0-4 1-7 5-10z', B)}{r(16, 29, 32, 16, W)}{r(22, 33, 20, 3, A, 1.5)}{r(26, 39, 12, 2.5, T, 1)}</>,
  shampoo: <>{t('M32 13V8h-8', N, 3)}{r(26, 12, 12, 6, N, 1.5)}{p('M22 18h20a4 4 0 0 1 4 4v30a5 5 0 0 1-5 5H23a5 5 0 0 1-5-5V22a4 4 0 0 1 4-4z', A)}{r(23, 28, 18, 18, W, 9)}{p('M32 31c4 5 5 7 5 9a5 5 0 0 1-10 0c0-2 1-4 5-9z', T)}</>,
  limpiador: <>{p('M22 7h17l6 5-2 3-6-3v5H25v-5l-3 5-4-2z', N)}{p('M26 17h11v6c6 3 8 8 8 14v15a5 5 0 0 1-5 5H24a5 5 0 0 1-5-5V37c0-6 2-11 7-14z', B)}{r(19, 35, 26, 14, A)}{t('M27 42l3.5 3.5 6.5-7', T, 3)}</>,
  detergente: <>{p('M14 14h36l3 42H11z', A)}{p('M14 14h36l.6 8H13.4z', T)}{c(32, 38, 11, W)}{p('M32 38l0-11a11 11 0 0 1 9.5 5.5zM32 38l9.500 5.500A11 11 0 0 1 32 49zM32 38l-9.500 5.500a11 11 0 0 1 0-11z', B)}</>,
  papel: <>{r(24, 13, 28, 36, L, 4)}{p('M24 13c7 0 11 8 11 18s-4 18-11 18-11-8-11-18 4-18 11-18z', W)}{t('M24 13c7 0 11 8 11 18s-4 18-11 18-11-8-11-18 4-18 11-18z', B, 2)}{p('M24 24c3 0 4 3 4 7s-1 7-4 7-4-3-4-7 1-7 4-7z', A)}{p('M35 34h17v20l-3-2-3 2-3-2-3 2-3-2-2 1.500z', W)}{t('M39 34v3M44 34v3M49 34v3', B, 2)}</>,
  jabon: <>{p('M14 32c0-8 6-10 18-10s18 2 18 10v10c0 7-6 9-18 9s-18-2-18-9z', B)}{p('M14 32c0-8 6-10 18-10s18 2 18 10-6 9-18 9-18-1-18-9z', W)}{t('M14 32c0-8 6-10 18-10s18 2 18 10-6 9-18 9-18-1-18-9z', B, 2)}{r(24, 28, 16, 6, A, 3)}{c(44, 13, 4, T)}{c(36, 9, 2.500, C)}</>,
  pan: <>{p('M9 27c0-8 6-11 12-11h24c6 0 10 4 10 10 0 4-2 6-4 7v18a3 3 0 0 1-3 3H16a3 3 0 0 1-3-3V34c-2-1-4-3-4-7z', A)}{p('M14 27c0-4 3-6 7-6h15c5 0 7 3 7 6 0 3-1.500 4-3.500 5v17h-22V32c-2-1-3.500-2-3.500-5z', C)}{t('M22 30v10M29 30v10', B, 2.500)}</>,
  helado: <>{p('M21 33h22L32 58z', B)}{t('M25 38l10 10M39 38 29 48', A, 1.800)}{c(25, 26, 9, W)}{c(39, 26, 9, A)}{c(32, 16, 9, T)}{t('M25 17a9 9 0 0 0-9 9', B, 1.500)}</>,
  blister: <>{r(12, 16, 40, 32, L, 4)}{[[21, 25], [32, 25], [43, 25], [21, 39], [32, 39], [43, 39]].map(([x, y], i) => <g key={i}>{c(x, y, 5, i % 2 ? T : W)}{c(x, y, 2, i % 2 ? W : C)}</g>)}</>,
  jarabe: <>{r(24, 6, 16, 9, W, 2)}{t('M28 7v7M32 7v7M36 7v7', G, 1.500)}{p('M25 15h14v4c5 2 7 5 7 9v24a5 5 0 0 1-5 5H23a5 5 0 0 1-5-5V28c0-4 2-7 7-9z', N)}{r(18, 30, 28, 19, W)}{p('M30 33h4v4h4v4h-4v4h-4v-4h-4v-4h4z', T)}</>,
  crema: <>{p('M13 12h38l-6 35H19z', C)}{r(20, 47, 24, 10, T, 2)}{p('M15 22h34l-2.700 16H17.700z', A)}{r(25, 28, 14, 3, W, 1.500)}</>,
  termometro: <>{t('M44 12 20 36', C, 11)}{t('M44 12 26 30', T, 3.500)}{c(18, 40, 9, A)}{c(18, 40, 4, B)}{t('M40 24l4 4M35 29l4 4M30 34l4 4', G, 2)}</>,
  martillo: <>{p('M12 14c6-5 14-5 20-3h8l3-3h7v14h-7l-3-3h-6v4H24v-5c-4-3-7-4-12-4z', N)}{r(25, 23, 9, 34, A, 3)}{r(25, 42, 9, 15, T, 3)}</>,
  foco: <>{p('M32 6c10 0 17 7 17 16 0 8-6 11-8 19H23c-2-8-8-11-8-19C15 13 22 6 32 6z', C)}{t('M27 26l5 5 5-5M32 31v10', T, 2.500)}{r(23, 42, 18, 4.500, G, 2)}{r(24, 47, 16, 4.500, N, 2)}{r(28, 52, 8, 4, N, 2)}</>,
  pintura: <>{t('M16 22c0-18 32-18 32 0', G, 2.500)}{r(14, 20, 36, 36, L, 3)}{r(12, 18, 40, 6, G, 3)}{r(14, 33, 36, 15, A)}{p('M14 24h26v11c0 3-5 3-5 0v-3c0-2-4-2-4 0v9c0 3-5 3-5 0V31c0-2-4-2-4 0v3c0 3-8 3-8 0z', A)}{r(22, 39, 20, 3, T, 1.500)}</>,
  tornillo: <>{p('M22 8h20v8H22z', N)}{p('M27 16h10v28l-5 12-5-12z', G)}{t('M25 24l14-4M25 31l14-4M25 38l14-4M26 45l12-4', A, 2.800)}{r(30, 8, 4, 5, T)}</>,
  cinta: <>{r(10, 14, 36, 38, A, 10)}{c(28, 32, 11, W)}{c(28, 32, 5, N)}{r(40, 44, 16, 8, T, 1)}{t('M46 44v3M51 44v3', N, 1.500)}{r(54, 42, 3, 12, N, 1)}</>,
  taladro: <>{p('M12 16h30v14H30l-2 4 4 18H17l-2-20c-3-1-5-3-5-7 0-5 0-7 2-9z', A)}{r(13, 50, 22, 8, N, 2)}{r(42, 18, 6, 10, N, 1)}{t('M48 23h10', G, 3)}{r(17, 20, 13, 3, T, 1.500)}</>,
  cuaderno: <>{r(15, 8, 36, 48, A, 3)}{r(15, 8, 8, 48, N, 3)}{r(28, 17, 18, 13, W, 1.500)}{r(31, 21, 12, 2, T, 1)}{r(31, 25, 8, 2, B, 1)}{t('M12 15h6M12 24h6M12 33h6M12 42h6M12 50h6', G, 2)}</>,
  lapicero: <>{p('M44 8l12 12-30 30-14 6 5-15z', A)}{p('M17 41 47 11l4 4-31 31z', T)}{p('M12 56l5-15 9 9z', C)}{p('M12 56l2-6 4 4z', N)}{p('M44 8l3-3c2-2 5-2 7 0l5 5c2 2 2 5 0 7l-3 3z', N)}</>,
  tijera: <>{t('M40 8 25 40M24 8l15 32', G, 5)}{t('M20 41a7 7 0 1 0 .1 0zM44 41a7 7 0 1 0 .1 0z', A, 4.500)}{c(32, 25, 2.500, T)}</>,
  goma: <>{p('M29 5h6l3 11H26z', N)}{r(20, 16, 24, 41, W, 5)}{r(20, 26, 24, 21, A)}{r(20, 16, 24, 41, 'none', 5)}{t('M25 16h14a5 5 0 0 1 5 5v31a5 5 0 0 1-5 5H25a5 5 0 0 1-5-5V21a5 5 0 0 1 5-5z', B, 1.500)}{r(25, 34, 14, 3, T, 1.500)}</>,
  polo: <>{p('M23 9c2 5 16 5 18 0l14 8-5 13-6-3v29H20V27l-6 3-5-13z', A)}{p('M23 9c2 5 16 5 18 0l-3-1c-2 3-10 3-12 0z', B)}{r(20, 34, 24, 6, T)}</>,
  jean: <>{p('M19 8h26l5 48H37l-5-29-5 29H14z', N)}{r(19, 8, 26, 5, A)}{t('M21 17c0 4 3 6 6 6M43 17c0 4-3 6-6 6', B, 1.800)}{r(30, 9, 4, 3, T, 1)}</>,
  zapatilla: <>{p('M8 24c4 3 9 3 13-2l5-5c3 9 10 13 20 15 7 1 10 4 10 10H8z', A)}{r(7, 42, 50, 7, W, 3.500)}{t('M10 49h44', T, 3)}{t('M27 24l5-3M31 28l5-3M36 31l4-3', W, 2.200)}{p('M8 24c2 1.500 4 2 6 2v10H8z', N)}</>,
  gorra: <>{p('M12 36c0-13 8-21 20-21s20 8 20 19l-8 2z', A)}{p('M32 15c-6 5-8 12-8 21H12c0-13 8-21 20-21z', N)}{p('M24 36c12-4 30-4 36 4-10 2-20 0-36 0z', B)}{c(32, 14, 2.500, T)}</>,
  verdura: <>{p('M14 32c0-9 6-14 14-14 2 0 4 1 5 1 9-3 17 3 17 13 0 12-8 24-16 24-1 0-2-1-3-1s-2 1-3 1c-8 0-14-12-14-24z', A)}{p('M33 18c0-7 4-11 11-12 0 7-4 11-11 12z', T)}{t('M32 19c0-4-1-7-3-9', N, 2.500)}{t('M21 27c-2 2-3 5-2 9', B, 2.500)}</>,
  carne: <>{p('M10 34c0-14 12-22 25-21 13 1 20 9 19 19-1 9-9 10-14 13-5 4-9 8-17 6-8-1-13-8-13-17z', A)}{p('M16 33c0-9 9-15 19-14 9 1 14 6 13 12-1 6-8 7-12 10s-8 6-13 4c-4-1-7-6-7-12z', B)}{c(29, 31, 5, W)}{c(29, 31, 2, L)}</>,
  generico: <>{p('M32 7 54 18v28L32 57 10 46V18z', A)}{p('M32 7 54 18 32 29 10 18z', B)}{p('M32 29v28L10 46V18z', '#17468f')}{p('M21 12.500 43 23.500v9l-5-2.500v-4L16 15z', T)}</>,
};

const REGLAS = [
  ['aceite', /aceite|vinagre/], ['leche', /leche|yogur|jugo|nectar|n[eé]ctar/], ['shampoo', /shampoo|champ[uú]|acondicionador|jab[oó]n l[ií]quido|suavizante|alcohol/],
  ['jabon', /jab[oó]n/], ['limpiador', /limpi|desinfect|lej[ií]a|sapolio|insectic|ambientad|esponja|trapo|escob/], ['detergente', /deterg|ariel|bolivar|\bace\b|lavavaj/],
  ['papel', /papel (hig|toall)|toalla|servillet|pa[nñ]al|higi[eé]nic/], ['crema', /crema|dental|kolynos|colgate|bloqueador|pomada|gel\b|t[eé]mpera|silicona/],
  ['botella', /gaseosa|agua|\bcola\b|\binca\b|vino|cerveza|sillao|salsa de soya|bebida|\bron\b|pisco|sporade|energiz/], ['conserva', /at[uú]n|conserva|sardina|durazno/], ['lata', /lata/],
  ['frasco', /mayonesa|mostaza|ketchup|mermelada|salsa|caf[eé]|\baj[ií]\b|aji-?no-?moto|alacena|miel|manjar|crema de/], ['pan', /\bpan\b|molde|bizcocho|queque|paneton|panet[oó]n|keke/],
  ['helado', /helado|paleta/], ['empaque', /galleta|papas|snack|chocolat|sublime|caramelo|chicle|golosina|wafer|cereal bar|doritos|chifle|piqueo|sopa|fideo/],
  ['saco', /arroz|az[uú]car|harina|menestra|lenteja|frejol|avena|\bsal\b|cemento|quinua|alimento/], ['caja', /cereal|corn|\bt[eé]\b|infusi|filtrante|caja|desayuno|huevo/],
  ['blister', /tableta|pastilla|c[aá]psula|paracetamol|ibuprofeno|amoxic|mg\b/], ['jarabe', /jarabe|gotas|suspensi/], ['termometro', /term[oó]metro/],
  ['martillo', /martillo|alicate|llave|destornill|herramient/], ['foco', /foco|bombill|led\b|luminaria/], ['pintura', /pintura|esmalte|thinner|barniz/], ['tornillo', /tornillo|clavo|perno|tuerca|tarugo/],
  ['cinta', /cinta|wincha/], ['taladro', /taladro|amoladora|sierra/], ['cuaderno', /cuaderno|block|agenda|libro|folder/], ['lapicero', /lapicero|l[aá]piz|plum[oó]n|bol[ií]grafo|color(es)?\b/],
  ['tijera', /tijera/], ['goma', /goma|cola blanca|\bcola sint|pegamento/], ['polo', /polo|camis|casaca|chompa|blusa/], ['jean', /jean|pantal|short/], ['zapatilla', /zapat|sandalia|calzado/], ['gorra', /gorra|sombrero/],
  ['verdura', /fruta|manzana|papa\b|tomate|cebolla|verdura|lim[oó]n|palta/], ['carne', /carne|pollo|\bres\b|cerdo|jam[oó]n|embutid|hot ?dog/],
];

/** Dibujo más parecido al artículo; una caja si no se reconoce. */
export const ilustracionDe = (nombre = '', familia = '') => {
  const buscar = (texto) => REGLAS.find(([, regla]) => regla.test(texto))?.[0];
  return buscar(String(nombre ?? '').toLowerCase()) ?? buscar(String(familia ?? '').toLowerCase()) ?? 'generico';
};

export const DIBUJOS_DISPONIBLES = Object.keys(DIBUJOS);

export const Ilustracion = React.memo(({ tipo, className = 'h-12 w-12' }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true" focusable="false">{DIBUJOS[tipo] ?? DIBUJOS.generico}</svg>
));
Ilustracion.displayName = 'Ilustracion';
