import { bootstrapApplication } from '@angular/platform-browser';
import { consoleShellConfig } from '@lib/console/shell-init';

import { App } from './app/app';

bootstrapApplication(App, consoleShellConfig).catch((err) =>
  console.error(err),
);
