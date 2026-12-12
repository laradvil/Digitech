import { Routes } from '@angular/router';
import {
  OrderStore,
  ProductStore,
  ImagePresetsStore,
  ProductCategoriesStore,
  anyAccessGuard,
  roleGuard,
  globalAdminGuard,
} from '@lib/console-data-access';

export const consoleRoutes: Routes = [
  {
    path: '',
    loadComponent: async () =>
      (await import('@lib/console/shell/layout')).ShellLayout,
    providers: [
      OrderStore,
      ProductStore,
      ImagePresetsStore,
      ProductCategoriesStore,
    ],
    children: [
      {
        path: 'no-destination',
        title: (route) => `${route.title} / No available destination`,
        canActivate: [anyAccessGuard],
        loadComponent: async () =>
          (await import('@lib/console/shell/fallback')).ShellFallbackPage,
      },
      {
        path: 'orders',
        title: (route) => `${route.title} / Orders`,
        data: { 'transition-order': 1 },
        canActivate: [roleGuard('orders:read')],
        loadChildren: async () =>
          (await import('@lib/console-feature-orders')).ordersRoutes,
      },
      {
        path: 'reports',
        title: (route) => `${route.title} / Reports`,
        data: { 'transition-order': 7 },
        canActivate: [roleGuard('reports:read')],
        loadChildren: async () =>
          (await import('@lib/console-feature-reports')).reportsRoutes,
      },
      {
        path: 'dashboard',
        title: (route) => `${route.title} / Dashboard`,
        data: { 'transition-order': 8 },
        canActivate: [roleGuard('reports:read')],
        loadChildren: async () =>
          (await import('@lib/console-feature-dashboard')).dashboardRoutes,
      },
      {
        path: 'products',
        title: (route) => `${route.title} / Products`,
        data: { 'transition-order': 2 },
        canActivate: [roleGuard('catalog:manage')],
        loadChildren: async () =>
          (await import('@lib/console-feature-products')).productsRoutes,
      },
      {
        path: 'product-categories',
        title: (route) => `${route.title} / Categories`,
        data: { 'transition-order': 3 },
        canActivate: [roleGuard('catalog:manage')],
        loadChildren: async () =>
          (await import('@lib/console-feature-product-categories'))
            .productCategoriesRoutes,
      },
      {
        path: 'image-gallery',
        title: (route) => `${route.title} / Image Gallery`,
        data: { 'transition-order': 4 },
        canActivate: [roleGuard('images:manage')],
        loadChildren: async () =>
          (await import('@lib/console-feature-image-gallery'))
            .imageGalleryRoutes,
      },
      {
        path: 'users',
        title: (route) => `${route.title} / Users`,
        data: { 'transition-order': 5 },
        canActivate: [roleGuard('users:manage')],
        loadChildren: async () =>
          // TODO: renamed these so it fits '@libs/console/feature-workspaces'
          (await import('@lib/console-feature-users')).usersRoutes,
      },
      {
        path: 'workspaces',
        title: (route) => `${route.title} / Workspaces`,
        canActivate: [globalAdminGuard],
        loadChildren: async () =>
          (await import('@lib/console/feature-workspaces')).workspacesRoutes,
      },
      {
        path: 'settings',
        title: (route) => `${route.title} / Settings`,
        data: { 'transition-order': 6 },
        canActivate: [roleGuard('settings:access')],
        loadChildren: async () =>
          (await import('@lib/console-feature-settings')).settingsRoutes,
      },
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'orders',
      },
      {
        path: '**',
        redirectTo: 'no-destination',
        pathMatch: 'full',
      },
    ],
  },
];
