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
    loadChildren: async () =>
      (await import('./terminal.routes')).terminalRoutes,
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
