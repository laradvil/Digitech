import { Routes } from '@angular/router';

export const workspacesRoutes: Routes = [
  {
    path: '',
    loadComponent: async () =>
      (await import('./workspaces.page')).WorkspacesPage,
  },
];
