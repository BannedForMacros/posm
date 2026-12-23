// Contenido de la demostración. Productos y precios de ejemplo, sin marcas reales.
export const GIROS = [
  { id: 'minimarket', nombre: 'Minimarket', tienda: 'Minimarket de ejemplo', productos: [
    { id: 1, nombre: 'Gaseosa 1.5 L', precio: 7.5, dibujo: 'botella' },
    { id: 2, nombre: 'Galletas de vainilla', precio: 1.2, dibujo: 'empaque', promo: true },
    { id: 3, nombre: 'Arroz extra 5 kg', precio: 23.9, dibujo: 'saco' },
    { id: 4, nombre: 'Leche entera 1 L', precio: 5.8, dibujo: 'leche' },
    { id: 5, nombre: 'Filete de atún', precio: 6.5, dibujo: 'conserva' },
    { id: 6, nombre: 'Detergente 900 g', precio: 11.9, dibujo: 'detergente' },
    { id: 7, nombre: 'Papel higiénico x4', precio: 6.9, dibujo: 'papel' },
    { id: 8, nombre: 'Pan de molde', precio: 8.5, dibujo: 'pan' },
  ] },
  { id: 'ferreteria', nombre: 'Ferretería', tienda: 'Ferretería de ejemplo', productos: [
    { id: 11, nombre: 'Martillo de uña', precio: 28, dibujo: 'martillo' },
    { id: 12, nombre: 'Foco LED 9 W', precio: 8.5, dibujo: 'foco', promo: true },
    { id: 13, nombre: 'Taladro percutor', precio: 189, dibujo: 'taladro' },
    { id: 14, nombre: 'Pintura látex 1 gal', precio: 45, dibujo: 'pintura' },
    { id: 15, nombre: 'Tornillos x100', precio: 6, dibujo: 'tornillo' },
    { id: 16, nombre: 'Wincha 5 m', precio: 14.9, dibujo: 'cinta' },
    { id: 17, nombre: 'Pegamento de contacto', precio: 7.5, dibujo: 'goma' },
    { id: 18, nombre: 'Limpiador multiusos', precio: 12, dibujo: 'limpiador' },
  ] },
  { id: 'farmacia', nombre: 'Farmacia', tienda: 'Farmacia de ejemplo', productos: [
    { id: 21, nombre: 'Tabletas x10', precio: 4.5, dibujo: 'blister' },
    { id: 22, nombre: 'Jabón neutro', precio: 3.5, dibujo: 'jabon', promo: true },
    { id: 23, nombre: 'Jarabe 120 ml', precio: 18.9, dibujo: 'jarabe' },
    { id: 24, nombre: 'Termómetro digital', precio: 22, dibujo: 'termometro' },
    { id: 25, nombre: 'Bloqueador solar', precio: 39.9, dibujo: 'crema' },
    { id: 26, nombre: 'Alcohol en gel', precio: 7.9, dibujo: 'shampoo' },
    { id: 27, nombre: 'Vitamina C x60', precio: 24, dibujo: 'frasco' },
    { id: 28, nombre: 'Pañuelos de papel', precio: 3.2, dibujo: 'papel' },
  ] },
  { id: 'libreria', nombre: 'Librería', tienda: 'Librería de ejemplo', productos: [
    { id: 31, nombre: 'Cuaderno A4', precio: 6.5, dibujo: 'cuaderno' },
    { id: 32, nombre: 'Lápiz 2B', precio: 1.5, dibujo: 'lapicero', promo: true },
    { id: 33, nombre: 'Tijera escolar', precio: 4.9, dibujo: 'tijera' },
    { id: 34, nombre: 'Goma líquida', precio: 3.8, dibujo: 'goma' },
    { id: 35, nombre: 'Colores x12', precio: 14, dibujo: 'caja' },
    { id: 36, nombre: 'Témpera 250 ml', precio: 9.9, dibujo: 'pintura' },
    { id: 37, nombre: 'Cinta adhesiva', precio: 2.5, dibujo: 'cinta' },
    { id: 38, nombre: 'Papel de regalo', precio: 2, dibujo: 'papel' },
  ] },
];

export const soles = (n) => `S/ ${Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const cifra = (n) => Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** Lleva 3, paga 2. */
export const rebaja = (p, cantidad) => (p.promo ? Math.floor(cantidad / 3) * p.precio : 0);
