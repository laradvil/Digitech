import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { LandingHighlightPill } from '@lib/landing-data-access';

/**
 * Interactive wrap-friendly pill selector with an internal `scaleX(0 -> 1)`
 * progress bar on the active pill during auto-advance.
 */
@Component({
  selector: 'pos-landing-highlight-pills',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './landing-highlight-pills.html',
  styleUrl: './landing-highlight-pills.css',
})
export class LandingHighlightPills {
  readonly pills = input.required<readonly LandingHighlightPill[]>();
  readonly activeIndex = input.required<number>();
  readonly accentHex = input.required<string>();
  readonly autoAdvancing = input<boolean>(false);
  readonly durationMs = input<number>(4200);

  readonly pillSelected = output<number>();
  readonly pillHovered = output<boolean>();
  readonly pillFocused = output<boolean>();

  protected selectPill(index: number): void {
    this.pillSelected.emit(index);
  }

  protected onFocusOut(event: FocusEvent): void {
    const container = event.currentTarget as HTMLElement | null;
    const nextTarget = event.relatedTarget as Node | null;
    if (!container || !nextTarget || !container.contains(nextTarget)) {
      this.pillFocused.emit(false);
    }
  }
}
