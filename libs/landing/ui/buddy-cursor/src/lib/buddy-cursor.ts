import { Component, inject, ViewEncapsulation } from '@angular/core';

import { BuddyCursorService } from './buddy-cursor.service';

@Component({
  selector: 'ui-buddy-cursor',
  styleUrl: './buddy-cursor.css',
  encapsulation: ViewEncapsulation.None,
  template: `
    @if (cursor.cursor(); as badge) {
      <div
        aria-hidden="true"
        class="ui-buddy-cursor-badge"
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
        class="ui-buddy-cursor"
        [style.left.px]="cursor.point().x"
        [style.top.px]="cursor.point().y"
        [style.--buddy-color]="buddy.color"
      >
        <span class="ui-buddy-cursor-avatar">{{ buddy.emoji }}</span>
        <span class="ui-buddy-cursor-chat">
          <strong>{{ buddy.name }}</strong> · {{ buddy.message }}
        </span>
      </div>
    }
  `,
})
export class UiBuddyCursor {
  protected readonly cursor = inject(BuddyCursorService);
}
