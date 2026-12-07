import { Routes } from '@angular/router';

export const usersRoutes: Routes = [
  {
    path: '',
    loadComponent: async () => (await import('./users.page')).UsersPage,
  },
];
