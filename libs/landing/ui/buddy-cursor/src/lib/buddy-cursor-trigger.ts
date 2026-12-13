import {
  Directive,
  HostBinding,
  HostListener,
  inject,
  input,
} from '@angular/core';

import {
  BuddyCursorTrigger,
  BuddyCursorTriggerSchema,
} from './buddy-cursor-schema';
import { BuddyCursorService } from './buddy-cursor.service';

@Directive({ selector: '[uiBuddyCursorTrigger]' })
export class UiBuddyCursorTrigger {
  readonly uiBuddyCursorTrigger = input.required<BuddyCursorTrigger>();
  readonly #cursor = inject(BuddyCursorService);

  @HostBinding('style.cursor')
  protected get pointerStyle(): string {
    return this.#cursor.buddy() ? 'none' : '';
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
    const persona = BuddyCursorTriggerSchema.safeParse(
      this.uiBuddyCursorTrigger(),
    );
    if (!persona.success) return;
    this.#cursor.setBuddy(persona.data);
    this.#cursor.move(event.clientX, event.clientY);
  }

  @HostListener('pointermove', ['$event'])
  onMove(event: PointerEvent): void {
    if (this.#cursor.buddy()) this.#cursor.move(event.clientX, event.clientY);
  }

  @HostListener('pointerleave')
  onLeave(): void {
    this.#cursor.setBuddy(null);
  }
}
