import { bootstrapApplication } from '@angular/platform-browser';
import { landingShellConfig } from '@landing/shell';

import { App } from './app/app';

bootstrapApplication(App, landingShellConfig).catch((err) =>
  console.error(err),
);
