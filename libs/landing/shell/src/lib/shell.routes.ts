import { Route } from '@angular/router';

export const lpShellRoutes: Route[] = [
  {
    path: 'about',
    loadComponent: () => import('@lp/feature-about').then((m) => m.LpAbout),
  },
  {
    path: 'use-cases/:slug',
    data: { displayKind: 'use-cases' },
    loadComponent: async () => {
      return (await import('@lp/feature-editorial')).LpEditorialPage;
    },
  },
  {
    path: 'use-cases',
    data: { displayKind: 'use-cases' },
    loadComponent: async () => {
      return (await import('@lp/feature-editorial')).LpEditorialPage;
    },
  },
  {
    path: 'support',
    data: { displayKind: 'support' },
    loadComponent: async () => {
      return (await import('@lp/feature-editorial')).LpEditorialPage;
    },
  },
  {
    path: 'privacy',
    data: { displayKind: 'privacy' },
    loadComponent: async () => {
      return (await import('@lp/feature-editorial')).LpEditorialPage;
    },
  },
  {
    path: '',
    loadComponent: () => import('@lp/feature-home').then((m) => m.LpHome),
  },
  {
    path: '**',
    redirectTo: '',
  },
];
