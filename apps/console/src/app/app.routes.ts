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
    loadChildren: async () => {
      return (await import('@lib/console-feature-shell'))
        .consoleFeatureShellRoutes;
    },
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
