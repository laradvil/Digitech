import {
  Directive,
  HostBinding,
  HostListener,
  inject,
  input,
} from '@angular/core';
import {
  LandingBuddyPersona,
  LandingBuddyPersonaSchema,
} from '@lib/landing-domain';

import { LandingCursorService } from '../services/landing-cursor.service';

@Directive({ selector: '[posBuddyTrigger]' })
export class LandingBuddyTriggerDirective {
  readonly posBuddyTrigger = input.required<LandingBuddyPersona>();
  private readonly cursor = inject(LandingCursorService);

  @HostBinding('style.cursor')
  protected get pointerStyle(): string {
    return this.cursor.buddy() ? 'none' : '';
  }

  @HostListener('pointerenter', ['$event'])
  onEnter(event: PointerEvent): void {
    if (
      event.pointerType !== 'mouse' ||
      !window.matchMedia(
        '(pointer: fine) and (prefers-reduced-motion: no-preference)',
      ).matches
    )
      return;
    const persona = LandingBuddyPersonaSchema.safeParse(this.posBuddyTrigger());
    if (!persona.success) return;
    this.cursor.setBuddy(persona.data);
    this.cursor.move(event.clientX, event.clientY);
  }

  @HostListener('pointermove', ['$event'])
  onMove(event: PointerEvent): void {
    if (this.cursor.buddy()) this.cursor.move(event.clientX, event.clientY);
  }

  @HostListener('pointerleave')
  onLeave(): void {
    this.cursor.setBuddy(null);
  }
}
