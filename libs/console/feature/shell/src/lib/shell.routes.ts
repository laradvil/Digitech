import { Routes } from '@angular/router';

export const consoleFeatureShellRoutes: Routes = [
  {
    path: '',
    title: (x) => `Welcome to ${x.title}`,
    loadComponent: async () => (await import('./shell')).Shell,
    children: [
      {
        path: 'product-categories',
        title: 'Product Categories',
        data: { 'transition-order': 1 },
        loadChildren: async () => {
          const mod = await import('@lib/console-feature-product-categories');
          return mod.consoleFeatureProductCategoriesRoutes;
        },
      },
      {
        path: 'settings',
        title: 'Settings',
        data: { 'transition-order': 0 },
        loadChildren: async () => {
          const mod = await import('@lib/console-feature-settings');
          return mod.consoleFeatureSettingsRoutes;
        },
      },
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'settings',
      },
    ],
  },
];
