import { Routes } from '@angular/router';

export const productsRoutes: Routes = [
  {
    path: '',
    loadComponent: async () => (await import('./products.page')).ProductsPage,
  },
];
