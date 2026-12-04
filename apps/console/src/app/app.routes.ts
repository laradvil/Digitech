import { Routes } from '@angular/router';

const redirectTo = 'terminal';

export const routes: Routes = [
  {
    path: 'examples',
    title: 'Examples',
    loadChildren: async () => {
      return (await import('@lib/console-feature-examples'))
        .consoleFeatureExamplesRoutes;
    },
  },
  {
    path: 'terminal',
    title: 'Terminal',
    loadComponent: async () => {
      return (await import('@lib/console-feature-shell')).Shell;
    },
    children: [
      {
        path: 'orders',
        title: (x) => `${x.title} / Orders`,
        data: { 'transition-order': 1 },
        loadChildren: async () =>
          (await import('@lib/console-feature-orders')).ordersRoutes,
      },
      {
        path: 'products',
        title: (x) => `${x.title} / Products`,
        data: { 'transition-order': 2 },
        loadChildren: async () =>
          (await import('@lib/console-feature-products')).productsRoutes,
      },
      {
        path: 'product-categories',
        title: (x) => `${x.title} / Categories`,
        data: { 'transition-order': 3 },
        loadChildren: async () =>
          (await import('@lib/console-feature-product-categories'))
            .consoleFeatureProductCategoriesRoutes,
      },
      {
        path: 'settings',
        title: (x) => `${x.title} / Settings`,
        data: { 'transition-order': 4 },
        loadChildren: async () =>
          (await import('@lib/console-feature-settings'))
            .consoleFeatureSettingsRoutes,
      },
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'orders',
      },
    ],
  },
  {
    path: '',
    pathMatch: 'full',
    redirectTo,
  },
  {
    path: '**',
    pathMatch: 'full',
    redirectTo,
  },
];
