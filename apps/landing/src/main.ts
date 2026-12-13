import { bootstrapApplication } from '@angular/platform-browser';
import { lpShellConfig } from '@lp/shell';

import { App } from './app/app';

bootstrapApplication(App, lpShellConfig).catch((err) => console.error(err));
