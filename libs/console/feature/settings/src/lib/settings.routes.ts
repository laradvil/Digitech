import { Routes } from '@angular/router';

export const settingsRoutes: Routes = [
  {
    path: '',
    loadComponent: async () => {
      const mod = await import('./settings.page');
      return mod.SettingsPage;
    },
  },
];
