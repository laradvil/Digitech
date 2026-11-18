import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: 'examples',
    title: 'Examples',
    loadChildren: async () => {
      const mod = await import('@lib/console-feature-examples');
      return mod.consoleFeatureExamplesRoutes;
    },
  },
  {
    path: 'terminal',
    title: 'Terminal',
    loadChildren: async () => {
      const mod = await import('@lib/console-feature-shell');
      return mod.consoleFeatureShellRoutes;
    },
  },
  {
    path: '',
    redirectTo: 'terminal',
    pathMatch: 'full',
  },
];
