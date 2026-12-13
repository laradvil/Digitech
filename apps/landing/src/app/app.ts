import { Component } from '@angular/core';
import { LandingShell } from '@landing/shell';

@Component({
  selector: 'pos-root',
  imports: [LandingShell],
  template: `<pos-landing-shell />`,
})
export class App {}
