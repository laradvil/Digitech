import { Routes } from '@angular/router';
import { anyAccessGuard, globalAdminGuard, roleGuard } from '@lib/console-data-access';
import {
  ImagePresetsStore,
  OrderStore,
  ProductCategoriesStore,
  ProductStore,
} from '@lib/console-data-access';

export const terminalRoutes: Routes = [
  {
    path: '',
    title: 'Terminal',
    loadComponent: async () =>
      (await import('@lib/console-feature-shell')).Shell,
    providers: [
      ImagePresetsStore,
      OrderStore,
      ProductCategoriesStore,
      ProductStore,
    ],
    children: [
      {
        path: 'no-destination',
        title: (route) => `${route.title} / No available destination`,
        canActivate: [anyAccessGuard],
        loadComponent: async () =>
          (await import('@lib/console-feature-shell')).NoAccessibleDestination,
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
            .consoleFeatureProductCategoriesRoutes,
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
          (await import('@lib/console-feature-users')).usersRoutes,
      },
      {
        path: 'workspaces',
        title: (route) => `${route.title} / Workspaces`,
        canActivate: [globalAdminGuard],
        loadComponent: async () =>
          (await import('@lib/console-feature-shell')).WorkspaceManagementPage,
      },
      {
        path: 'settings',
        title: (route) => `${route.title} / Settings`,
        data: { 'transition-order': 6 },
        canActivate: [roleGuard('settings:access')],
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
];
