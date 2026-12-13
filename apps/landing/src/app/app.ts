import { Component } from '@angular/core';
import { LpShell } from '@lp/shell';

@Component({
  selector: 'lp-root',
  imports: [LpShell],
  template: `<lp-shell />`,
})
export class App {}
