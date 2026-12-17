import { bootstrapApplication } from '@angular/platform-browser';
import { consoleShellConfig } from '@console/shell';

import { App } from './app/app';

bootstrapApplication(App, consoleShellConfig).catch((err) =>
  console.error(err),
);
