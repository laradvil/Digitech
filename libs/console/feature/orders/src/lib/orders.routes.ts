import { Routes } from '@angular/router';

import { confirmNewOrderLeave } from './new-order-page/new-order-page.guard';

export const ordersRoutes: Routes = [
  {
    path: 'new',
    title: 'New order',
    data: { 'transition-order': 2 },
    canDeactivate: [confirmNewOrderLeave],
    loadComponent: async () =>
      (await import('./new-order-page/new-order-page')).NewOrderPage,
  },
  {
    path: '',
    loadComponent: async () => (await import('./orders.page')).OrdersPage,
  },
  {
    path: '**',
    redirectTo: '',
    pathMatch: 'full',
  },
];
