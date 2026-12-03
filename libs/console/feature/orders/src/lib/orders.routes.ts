import { Routes } from '@angular/router';

export const ordersRoutes: Routes = [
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
