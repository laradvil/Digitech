import { Routes } from '@angular/router';

export const dashboardRoutes: Routes = [
  {
    path: '',
    loadComponent: async () => (await import('./dashboard.page')).DashboardPage,
  },
];
