import { Routes } from '@angular/router';

/** Una línea por dirección. Cada funcionalidad define sus pantallas y se carga al entrar en ella (D47 de Musa). */
export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadChildren: () => import('./features/home/home.routes').then((m) => m.HOME_ROUTES),
  },
  {
    path: 'orders',
    loadChildren: () => import('./features/sales/sales.routes').then((m) => m.SALES_ROUTES),
  },
  {
    path: 'products',
    loadChildren: () => import('./features/catalog/catalog.routes').then((m) => m.PRODUCT_ROUTES),
  },
  {
    path: 'categories',
    loadChildren: () => import('./features/catalog/catalog.routes').then((m) => m.CATEGORY_ROUTES),
  },
  {
    path: 'customers',
    loadChildren: () =>
      import('./features/customers/customers.routes').then((m) => m.CUSTOMER_ROUTES),
  },
  {
    path: 'customer-types',
    loadChildren: () =>
      import('./features/customers/customers.routes').then((m) => m.CUSTOMER_TYPE_ROUTES),
  },
  {
    path: 'branches',
    loadChildren: () =>
      import('./features/organization/organization.routes').then((m) => m.BRANCH_ROUTES),
  },
  {
    path: 'employees',
    loadChildren: () =>
      import('./features/organization/organization.routes').then((m) => m.EMPLOYEE_ROUTES),
  },
  {
    path: 'countries',
    loadChildren: () =>
      import('./features/organization/organization.routes').then((m) => m.COUNTRY_ROUTES),
  },
  {
    path: '**',
    loadChildren: () =>
      import('./features/not-found/not-found.routes').then((m) => m.NOT_FOUND_ROUTES),
  },
];
