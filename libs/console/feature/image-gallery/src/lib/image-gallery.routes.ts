import { Routes } from '@angular/router';

export const imageGalleryRoutes: Routes = [
  {
    path: '',
    loadComponent: async () =>
      (await import('./image-gallery.page')).ImageGalleryPage,
  },
];
