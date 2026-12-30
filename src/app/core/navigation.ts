/** Lo que está construido, agrupado por contexto de Musa. Lo usan el menú y el inicio. */
export const SECTIONS = [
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
] as const;
