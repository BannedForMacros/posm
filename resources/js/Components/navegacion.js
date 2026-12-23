// Menú de la aplicación, agrupado por tarea. `soloAdmin` lo oculta a los operadores (el servidor también lo impide).
import {
  BadgePercent, BarChart3, Boxes, Building2, ClipboardList, FileText, HandCoins, LayoutDashboard, PackageOpen,
  PackagePlus, ReceiptText, Ruler, ShoppingCart, Store, Tags, Truck, UserRound, Wallet, Warehouse, ArrowLeftRight,
} from 'lucide-react';

export const INICIO = [
  { nombre: 'Inicio', href: '/dashboard', icono: LayoutDashboard },
  { nombre: 'Reportes', href: '/reportes', icono: BarChart3, soloAdmin: true },
];

export const GRUPOS = [
  { clave: 'vender', nombre: 'Ventas y caja', items: [
    { nombre: 'Ventas', href: '/ventas', icono: ReceiptText },
    { nombre: 'Caja', href: '/caja', icono: Wallet },
    { nombre: 'Cuentas por cobrar', href: '/cuentas-cobrar', icono: HandCoins },
    { nombre: 'Promociones', href: '/promociones', icono: BadgePercent, soloAdmin: true },
    { nombre: 'Clientes', href: '/clientes', icono: UserRound },
  ] },
  { clave: 'productos', nombre: 'Productos', items: [
    { nombre: 'Artículos', href: '/articulos-manage', icono: Boxes },
    { nombre: 'Familias', href: '/familias', icono: Tags },
    { nombre: 'Listas de precios', href: '/lista-precios', icono: ClipboardList },
    { nombre: 'Unidades de medida', href: '/unidades-medida', icono: Ruler },
  ] },
  { clave: 'inventario', nombre: 'Compras e inventario', items: [
    { nombre: 'Compras', href: '/facturacion', icono: ShoppingCart },
    { nombre: 'Proveedores', href: '/proveedores', icono: Truck },
    { nombre: 'Stock', href: '/inventario', icono: PackageOpen },
    { nombre: 'Stock inicial', href: '/inventario-inicial', icono: PackagePlus },
    { nombre: 'Movimientos', href: '/warehouse-movements', icono: ArrowLeftRight },
    { nombre: 'Documentos de almacén', href: '/warehouse-documents', icono: FileText },
  ] },
  { clave: 'negocio', nombre: 'Mi negocio', items: [
    { nombre: 'Sucursales', href: '/sucursales', icono: Building2 },
    { nombre: 'Almacenes', href: '/almacenes', icono: Warehouse },
    { nombre: 'Cajas', href: '/cajas', icono: Store, soloAdmin: true },
  ] },
];

export const esActiva = (ruta, href) => ruta === href || ruta.startsWith(`${href}/`);
