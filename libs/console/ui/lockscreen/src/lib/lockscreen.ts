import { CurrencyPipe, DatePipe } from '@angular/common';
import {
  Component,
  HostListener,
  OnDestroy,
  input,
  output,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import type { AppLocale } from '@lib/console-core';

export type LockscreenAppearance = 'dark' | 'light';

export type LockscreenBackgroundLayer =
  | {
      readonly id: string;
      readonly order: number;
      readonly kind: 'gradient';
      readonly css?: string;
    }
  | {
      readonly id: string;
      readonly order: number;
      readonly kind: 'image';
      readonly src: string;
      readonly alt?: string;
      readonly position?: string;
      readonly overlay?: string;
    }
  | {
      readonly id: string;
      readonly order: number;
      readonly kind: 'color';
      readonly color: string;
    };

export interface LockscreenQueueItem {
  readonly id: string;
  readonly title: string;
  readonly detail: string;
  readonly status?: string;
}

export interface LockscreenShiftSummary {
  readonly cashierName: string;
  readonly sales: number;
  readonly completedOrders: number;
  readonly averageTicket: number;
}

export interface LockscreenConfig {
  readonly appearance?: LockscreenAppearance;
  readonly brand: string;
  readonly locale: AppLocale;
  readonly lockScreenLabel: string;
  readonly caption: string;
  readonly unlockLabel: string;
  readonly busyLabel: string;
  readonly connectedLabel: string;
  readonly queueTitle: string;
  readonly queueActiveLabel: string;
  readonly keyboardHint: string;
  readonly localTimeLabel: string;
  readonly shiftLabel: string;
  readonly shiftSalesToday: string;
  readonly paidOrdersLabel: string;
  readonly averageTicketLabel: string;
  readonly queueItems: readonly LockscreenQueueItem[];
  readonly showQueueWidget?: boolean;
  readonly shiftSummary?: LockscreenShiftSummary;
  readonly showShiftSummaryWidget?: boolean;
  readonly queueEmptyTitle: string;
  readonly queueEmptyDescription: string;
  readonly backgrounds: readonly LockscreenBackgroundLayer[];
  readonly projectedBackgroundOrder?: number;
}

@Component({
  selector: 'pos-console-ui-lockscreen',
  templateUrl: './lockscreen.html',
  styleUrls: ['./lockscreen.css', './lockscreen-theme.css'],
  imports: [CurrencyPipe, DatePipe, MatButtonModule, MatIconModule],
})
export class Lockscreen implements OnDestroy {
  readonly config = input.required<LockscreenConfig>();
  readonly busy = input(false);
  readonly fading = input(false);
  readonly widgetsFading = input(false);
  readonly canUnlock = input(true);
  readonly unlockRequested = output<void>();
  protected readonly now = signal(new Date());

  private readonly clockInterval = setInterval(
    () => this.now.set(new Date()),
    1000,
  );

  protected requestUnlock(): void {
    if (!this.busy() && !this.fading() && this.canUnlock()) {
      this.unlockRequested.emit();
    }
  }

  @HostListener('window:keydown.enter', ['$event'])
  protected onEnter(event: Event): void {
    if (this.busy() || this.fading() || !this.canUnlock()) return;
    event.preventDefault();
    this.requestUnlock();
  }

  ngOnDestroy(): void {
    clearInterval(this.clockInterval);
  }
}
