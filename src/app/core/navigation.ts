/** Lo que está construido, agrupado por contexto de Musa. Lo usan el menú y el inicio. */
export const SECTIONS = [
  {
    title: 'Ventas',
    links: [
      { path: '/orders', label: 'Pedidos', about: 'Crear pedidos y llevarlos hasta la entrega' },
    ],
  },
  {
    title: 'Organización',
    links: [
      { path: '/countries', label: 'Países', about: 'Dónde hay sucursales y clientes' },
      { path: '/branches', label: 'Sucursales', about: 'Las tiendas y su dirección' },
      { path: '/employees', label: 'Empleados', about: 'Quién atiende en cada sucursal' },
    ],
  },
  {
    title: 'Clientes',
    links: [
      { path: '/customers', label: 'Clientes', about: 'Quién compra, con su contacto' },
      { path: '/customer-types', label: 'Tipos de cliente', about: 'Cómo se clasifican' },
    ],
  },
  {
    title: 'Catálogo',
    links: [
      { path: '/products', label: 'Productos', about: 'Lo que se vende, con su precio y su stock' },
      { path: '/categories', label: 'Categorías', about: 'Cómo se agrupan los productos' },
    ],
  },
] as const;
