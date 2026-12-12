import { Component, inject } from '@angular/core';

import { LandingCursorService } from '../../services/landing-cursor.service';

@Component({
  selector: 'pos-landing-buddy-cursors',
  template: `
    @if (cursor.cursor(); as badge) {
      <div
        aria-hidden="true"
        class="pos-cursor-badge"
        [style.left.px]="cursor.point().x"
        [style.top.px]="cursor.point().y"
        [style.backgroundColor]="badge.color"
        [style.color]="badge.textColor"
      >
        {{ badge.variant === 'chat' ? '💬 ' + badge.label : badge.label }}
      </div>
    }
    @if (cursor.buddy(); as buddy) {
      <div
        aria-hidden="true"
        class="pos-buddy-cursor"
        [style.left.px]="cursor.point().x"
        [style.top.px]="cursor.point().y"
        [style.--buddy-color]="buddy.color"
      >
        <span class="pos-buddy-avatar">{{ buddy.emoji }}</span>
        <span class="pos-buddy-chat"
          ><strong>{{ buddy.name }}</strong> · {{ buddy.message }}</span
        >
      </div>
    }
  `,
  styleUrl: './landing-buddy-cursors.css',
})
export class LandingBuddyCursors {
  protected readonly cursor = inject(LandingCursorService);
}
