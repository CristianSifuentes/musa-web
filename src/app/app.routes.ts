import { Type } from '@angular/core';
import { Routes } from '@angular/router';
import { confirmUnsavedChanges } from './shared/form/unsaved-changes';

type Load = () => Promise<Type<unknown>>;

/** Cada maestro tiene las mismas tres rutas: lista, alta y edición. */
function master(
  path: string,
  titles: { list: string; create: string; edit: string },
  list: Load,
  form: Load,
): Routes {
  return [
    { path, title: `${titles.list} · Musa`, loadComponent: list },
    {
      path: `${path}/new`,
      title: `${titles.create} · Musa`,
      loadComponent: form,
      canDeactivate: [confirmUnsavedChanges],
    },
    {
      path: `${path}/:id/edit`,
      title: `${titles.edit} · Musa`,
      loadComponent: form,
      canDeactivate: [confirmUnsavedChanges],
    },
  ];
}

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Inicio · Musa',
    loadComponent: () => import('./features/home/home-page').then((m) => m.HomePage),
  },
  {
    path: 'orders',
    title: 'Pedidos · Musa',
    loadComponent: () => import('./features/sales/orders-page').then((m) => m.OrdersPage),
  },
  {
    path: 'orders/new',
    title: 'Nuevo pedido · Musa',
    loadComponent: () => import('./features/sales/order-form-page').then((m) => m.OrderFormPage),
    canDeactivate: [confirmUnsavedChanges],
  },
  {
    path: 'orders/:id',
    title: 'Pedido · Musa',
    loadComponent: () => import('./features/sales/order-page').then((m) => m.OrderPage),
    canDeactivate: [confirmUnsavedChanges],
  },
  ...master(
    'countries',
    { list: 'Países', create: 'Nuevo país', edit: 'Editar país' },
    () => import('./features/organization/countries-page').then((m) => m.CountriesPage),
    () => import('./features/organization/country-form-page').then((m) => m.CountryFormPage),
  ),
  ...master(
    'branches',
    { list: 'Sucursales', create: 'Nueva sucursal', edit: 'Editar sucursal' },
    () => import('./features/organization/branches-page').then((m) => m.BranchesPage),
    () => import('./features/organization/branch-form-page').then((m) => m.BranchFormPage),
  ),
  ...master(
    'employees',
    { list: 'Empleados', create: 'Nuevo empleado', edit: 'Editar empleado' },
    () => import('./features/organization/employees-page').then((m) => m.EmployeesPage),
    () => import('./features/organization/employee-form-page').then((m) => m.EmployeeFormPage),
  ),
  ...master(
    'customers',
    { list: 'Clientes', create: 'Nuevo cliente', edit: 'Editar cliente' },
    () => import('./features/customers/customers-page').then((m) => m.CustomersPage),
    () => import('./features/customers/customer-form-page').then((m) => m.CustomerFormPage),
  ),
  ...master(
    'customer-types',
    { list: 'Tipos de cliente', create: 'Nuevo tipo de cliente', edit: 'Editar tipo de cliente' },
    () => import('./features/customers/customer-types-page').then((m) => m.CustomerTypesPage),
    () =>
      import('./features/customers/customer-type-form-page').then((m) => m.CustomerTypeFormPage),
  ),
  ...master(
    'products',
    { list: 'Productos', create: 'Nuevo producto', edit: 'Editar producto' },
    () => import('./features/catalog/products-page').then((m) => m.ProductsPage),
    () => import('./features/catalog/product-form-page').then((m) => m.ProductFormPage),
  ),
  ...master(
    'categories',
    { list: 'Categorías', create: 'Nueva categoría', edit: 'Editar categoría' },
    () => import('./features/catalog/categories-page').then((m) => m.CategoriesPage),
    () => import('./features/catalog/category-form-page').then((m) => m.CategoryFormPage),
  ),
  {
    path: '**',
    title: 'Página no encontrada · Musa',
    loadComponent: () => import('./features/home/not-found-page').then((m) => m.NotFoundPage),
  },
];
