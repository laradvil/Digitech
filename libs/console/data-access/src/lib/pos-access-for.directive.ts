import {
  Directive,
  effect,
  inject,
  input,
  TemplateRef,
  ViewContainerRef,
} from '@angular/core';
import type { ConsolePermissionInput } from '@lib/console-domain';

import { RoleAccessService } from './role-access.service';

@Directive({ selector: '[posAccessFor]' })
export class PosAccessForDirective {
  readonly posAccessFor = input.required<ConsolePermissionInput>();

  private readonly access = inject(RoleAccessService);
  private readonly template = inject<TemplateRef<unknown>>(TemplateRef);
  private readonly container = inject(ViewContainerRef);
  private hasView = false;

  constructor() {
    effect(() => {
      if (this.access.can(this.posAccessFor())) {
        if (!this.hasView) {
          this.container.createEmbeddedView(this.template);
          this.hasView = true;
        }
      } else if (this.hasView) {
        this.container.clear();
        this.hasView = false;
      }
    });
  }
}
