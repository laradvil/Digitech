import { Routes } from '@angular/router';
import { roleGuard } from '@lib/console-data-access';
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
        path: 'orders',
        title: (route) => `${route.title} / Orders`,
        data: { 'transition-order': 1 },
        canActivate: [roleGuard(['CASHIER'])],
        loadChildren: async () =>
          (await import('@lib/console-feature-orders')).ordersRoutes,
      },
      {
        path: 'products',
        title: (route) => `${route.title} / Products`,
        data: { 'transition-order': 2 },
        canActivate: [roleGuard(['ADMIN', 'OWNER'])],
        loadChildren: async () =>
          (await import('@lib/console-feature-products')).productsRoutes,
      },
      {
        path: 'product-categories',
        title: (route) => `${route.title} / Categories`,
        data: { 'transition-order': 3 },
        canActivate: [roleGuard(['ADMIN', 'OWNER'])],
        loadChildren: async () =>
          (await import('@lib/console-feature-product-categories'))
            .consoleFeatureProductCategoriesRoutes,
      },
      {
        path: 'image-gallery',
        title: (route) => `${route.title} / Image Gallery`,
        data: { 'transition-order': 4 },
        canActivate: [roleGuard(['ADMIN', 'OWNER'])],
        loadChildren: async () =>
          (await import('@lib/console-feature-image-gallery'))
            .imageGalleryRoutes,
      },
      {
        path: 'settings',
        title: (route) => `${route.title} / Settings`,
        data: { 'transition-order': 5 },
        canActivate: [roleGuard(['ADMIN', 'OWNER', 'CASHIER'])],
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
