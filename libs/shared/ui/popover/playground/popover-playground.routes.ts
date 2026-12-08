import type { Routes } from '@angular/router';

import { PosPopoverPlaygroundComponent } from './popover-playground';

export const posPopoverPlaygroundRoutes: Routes = [
  {
    path: '',
    component: PosPopoverPlaygroundComponent,
  },
  {
    path: ':scenario',
    component: PosPopoverPlaygroundComponent,
  },
];
