import { Routes } from '@angular/router';
import { confirmUnsavedChanges } from '../../core/guards/unsaved-changes';

export const SALES_ROUTES: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Pedidos · Musa',
    loadComponent: () => import('./pages/orders-page/orders-page').then((m) => m.OrdersPage),
  },
  {
    path: 'new',
    title: 'Nuevo pedido · Musa',
    loadComponent: () =>
      import('./pages/order-form-page/order-form-page').then((m) => m.OrderFormPage),
    canDeactivate: [confirmUnsavedChanges],
  },
  {
    path: ':id',
    title: 'Pedido · Musa',
    loadComponent: () => import('./pages/order-page/order-page').then((m) => m.OrderPage),
    canDeactivate: [confirmUnsavedChanges],
  },
];
