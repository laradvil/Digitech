import { Route } from '@angular/router';

export const appRoutes: Route[] = [
  {
    path: 'about',
    loadComponent: () =>
      import('@lib/landing-feature-about').then((m) => m.LandingFeatureAbout),
  },
  {
    path: 'use-cases/:slug',
    data: { displayKind: 'use-cases' },
    loadComponent: async () => {
      return (await import('@lib/landing-feature-editorial'))
        .LandingEditorialPage;
    },
  },
  {
    path: 'use-cases',
    data: { displayKind: 'use-cases' },
    loadComponent: async () => {
      return (await import('@lib/landing-feature-editorial'))
        .LandingEditorialPage;
    },
  },
  {
    path: 'support',
    data: { displayKind: 'support' },
    loadComponent: async () => {
      return (await import('@lib/landing-feature-editorial'))
        .LandingEditorialPage;
    },
  },
  {
    path: 'privacy',
    data: { displayKind: 'privacy' },
    loadComponent: async () => {
      return (await import('@lib/landing-feature-editorial'))
        .LandingEditorialPage;
    },
  },
  {
    path: '',
    loadComponent: () =>
      import('@lib/landing-feature-home').then((m) => m.LandingFeatureHome),
  },
  {
    path: '**',
    redirectTo: '',
  },
];
