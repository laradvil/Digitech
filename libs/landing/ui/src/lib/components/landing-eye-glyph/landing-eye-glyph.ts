import { DOCUMENT } from '@angular/common';
import {
  afterNextRender,
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';

/**
 * Reusable interactive eye emblem modeled after `getspot.live`.
 * Accepts a numeric pixel size (e.g. `28`) or responsive CSS expression
 * (e.g. `'clamp(72px, 14.5vw, 240px)'`) and tracks pointer movement smoothly.
 */
@Component({
  selector: 'pos-landing-eye-glyph',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './landing-eye-glyph.css',
  host: {
    class: 'relative inline-block shrink-0 select-none',
    '[class.cursor-pointer]': 'interactive()',
    '[attr.data-interactive]': 'interactive() ? "true" : null',
    '[attr.data-pop-in]': 'popIn() ? "true" : null',
    '(click)': 'onBoop()',
  },
  template: `
    @if (booped()) {
      <span
        aria-hidden="true"
        class="type-landing-ui pointer-events-none absolute -top-9 left-1/2 z-20 -translate-x-1/2 rounded-full bg-landing-solo px-3 py-1.5 text-xs whitespace-nowrap text-black shadow-lg"
      >
        boop!
      </span>
    }

    <div
      #eyeSocket
      aria-hidden="true"
      class="pos-landing-eye-socket relative flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-landing-soft-white"
      [class.is-blinking]="blinking()"
      [class.is-booped]="booped()"
      [style.width]="resolvedSize()"
      [style.height]="resolvedSize()"
    >
      <div
        class="h-[58%] w-[58%] rounded-full bg-black transition-transform duration-75 ease-out"
        [style.transform]="pupilTransform()"
      ></div>
    </div>
  `,
})
export class LandingEyeGlyph {
  private readonly doc = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly eyeSocket =
    viewChild<ElementRef<HTMLElement>>('eyeSocket');

  readonly size = input<number | string>(28);
  readonly interactive = input(false, { transform: booleanAttribute });
  readonly blink = input(true, { transform: booleanAttribute });
  readonly popIn = input(false, { transform: booleanAttribute });

  protected readonly resolvedSize = computed(() => {
    const raw = this.size();
    return typeof raw === 'number' ? `${raw}px` : raw;
  });

  protected readonly offsetX = signal(0);
  protected readonly offsetY = signal(0);
  protected readonly blinking = signal(false);
  protected readonly booped = signal(false);

  protected readonly pupilTransform = computed(
    () =>
      `translate(${this.offsetX().toFixed(2)}px, ${this.offsetY().toFixed(2)}px)`,
  );

  constructor() {
    afterNextRender(() => {
      const win = this.doc.defaultView;
      if (!win) {
        return;
      }

      const reducedMotion = win.matchMedia(
        '(prefers-reduced-motion: reduce)',
      ).matches;
      if (reducedMotion) {
        return;
      }

      let rafId: number | null = null;
      let lastX = 0;
      let lastY = 0;

      const updatePupil = () => {
        rafId = null;
        const el = this.eyeSocket()?.nativeElement;
        if (!el) {
          return;
        }
        const rect = el.getBoundingClientRect();
        if (rect.width <= 0) {
          return;
        }
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dx = lastX - cx;
        const dy = lastY - cy;
        const dist = Math.hypot(dx, dy);
        if (dist < 1) {
          return;
        }
        const pupilDiameter = rect.width * 0.58;
        const maxTravel = (rect.width - pupilDiameter) * 0.44;
        const factor = Math.min(1, dist / 240);
        this.offsetX.set((dx / dist) * maxTravel * factor);
        this.offsetY.set((dy / dist) * maxTravel * factor);
      };

      const onPointerMove = (event: PointerEvent) => {
        lastX = event.clientX;
        lastY = event.clientY;
        if (rafId === null) {
          rafId = win.requestAnimationFrame(updatePupil);
        }
      };

      win.addEventListener('pointermove', onPointerMove, { passive: true });

      let blinkTimer: number | null = null;
      let blinkResetTimer: number | null = null;

      if (this.blink()) {
        blinkTimer = win.setInterval(() => {
          this.blinking.set(true);
          blinkResetTimer = win.setTimeout(() => {
            this.blinking.set(false);
          }, 160);
        }, 4800);
      }

      this.destroyRef.onDestroy(() => {
        win.removeEventListener('pointermove', onPointerMove);
        if (rafId !== null) {
          win.cancelAnimationFrame(rafId);
        }
        if (blinkTimer !== null) {
          win.clearInterval(blinkTimer);
        }
        if (blinkResetTimer !== null) {
          win.clearTimeout(blinkResetTimer);
        }
      });
    });
  }

  protected onBoop(): void {
    if (!this.interactive()) {
      return;
    }
    const win = this.doc.defaultView;
    if (!win) {
      return;
    }
    if (win.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    this.booped.set(true);
    win.setTimeout(() => this.booped.set(false), 650);
  }
}
