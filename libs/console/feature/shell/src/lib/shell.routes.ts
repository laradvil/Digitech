import { Routes } from '@angular/router';

export const consoleFeatureShellRoutes: Routes = [
  {
    path: '',
    title: (x) => `${x.title} / Terminal`,
    loadComponent: async () => (await import('./shell')).Shell,
    children: [
      {
        path: 'product-categories',
        title: 'Product Categories',
        data: { 'transition-order': 2 },
        loadChildren: async () => {
          const mod = await import('@lib/console-feature-product-categories');
          return mod.consoleFeatureProductCategoriesRoutes;
        },
      },
      {
        path: 'products',
        title: (x) => `${x.title} / Terminal / Products`,
        data: { 'transition-order': 1 },
        loadChildren: async () => {
          const mod = await import('@lib/console-feature-products');
          return mod.productsRoutes;
        },
      },
      {
        path: 'settings',
        title: 'Settings',
        data: { 'transition-order': 3 },
        loadChildren: async () => {
          const mod = await import('@lib/console-feature-settings');
          return mod.consoleFeatureSettingsRoutes;
        },
      },
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'products',
      },
      {
        path: '**',
        pathMatch: 'full',
        redirectTo: 'products',
      },
    ],
  },
];
