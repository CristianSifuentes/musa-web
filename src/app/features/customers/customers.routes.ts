import { masterRoutes } from '../../core/master/master-routes';

export const CUSTOMER_ROUTES = masterRoutes(
  { list: 'Clientes', create: 'Nuevo cliente', edit: 'Editar cliente' },
  () => import('./pages/customers-page/customers-page').then((m) => m.CustomersPage),
  () => import('./pages/customer-form-page/customer-form-page').then((m) => m.CustomerFormPage),
);

export const CUSTOMER_TYPE_ROUTES = masterRoutes(
  { list: 'Tipos de cliente', create: 'Nuevo tipo de cliente', edit: 'Editar tipo de cliente' },
  () => import('./pages/customer-types-page/customer-types-page').then((m) => m.CustomerTypesPage),
  () =>
    import('./pages/customer-type-form-page/customer-type-form-page').then(
      (m) => m.CustomerTypeFormPage,
    ),
);
