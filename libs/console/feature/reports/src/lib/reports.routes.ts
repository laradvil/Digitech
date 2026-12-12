import { Routes } from '@angular/router';

export const reportsRoutes: Routes = [
  {
    path: '',
    loadComponent: async () => (await import('./reports.page')).ReportsPage,
  },
];
