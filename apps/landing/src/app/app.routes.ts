import { Route } from '@angular/router';

export const appRoutes: Route[] = [
  {
    path: '',
    loadComponent: () =>
      import('@lib/landing-feature-home').then((m) => m.LandingFeatureHome),
  },
  {
    path: 'about',
    loadComponent: () =>
      import('@lib/landing-feature-about').then((m) => m.LandingFeatureAbout),
  },
  {
    path: 'use-cases',
    loadComponent: () =>
      import('@lib/landing-feature-use-cases').then(
        (m) => m.LandingUseCasesPage,
      ),
  },
  {
    path: 'use-cases/:slug',
    loadComponent: () =>
      import('@lib/landing-feature-use-cases').then(
        (m) => m.LandingUseCasesPage,
      ),
  },
  {
    path: 'journal',
    loadComponent: () =>
      import('@lib/landing-feature-journal').then(
        (m) => m.LandingJournalPage,
      ),
  },
  {
    path: 'journal/:slug',
    loadComponent: () =>
      import('@lib/landing-feature-journal').then(
        (m) => m.LandingJournalPage,
      ),
  },
  {
    path: 'support',
    loadComponent: () =>
      import('@lib/landing-feature-support').then(
        (m) => m.LandingSupportPage,
      ),
  },
  {
    path: 'privacy',
    loadComponent: () =>
      import('@lib/landing-feature-privacy').then(
        (m) => m.LandingPrivacyPage,
      ),
  },
  {
    path: '**',
    redirectTo: '',
  },
];
