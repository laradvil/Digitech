import { Component, input } from '@angular/core';

const MARQUEE_REPEATS = [0, 1, 2, 3] as const;

/**
 * Full-width uppercase marquee eyebrow paired with an accessible `.sr-only` h2.
 * Falls back to a clean static display eyebrow when `prefers-reduced-motion` is enabled.
 */
@Component({
  selector: 'pos-landing-marquee-eyebrow',
  styles: [
    `
      @keyframes posLandingMarquee {
        0% {
          transform: translate3d(0, 0, 0);
        }
        100% {
          transform: translate3d(-50%, 0, 0);
        }
      }
      .pos-landing-marquee-track {
        display: flex;
        width: max-content;
        animation: posLandingMarquee 26s linear infinite;
        will-change: transform;
      }
      @media (prefers-reduced-motion: reduce) {
        .pos-landing-marquee-track {
          animation: none;
          transform: none;
          width: 100%;
          justify-content: center;
        }
        [data-marquee-duplicate='true'] {
          display: none;
        }
      }
    `,
  ],
  template: `
    <div class="w-full overflow-hidden py-2">
      <h2 class="sr-only">{{ text() }}</h2>
      <div
        aria-hidden="true"
        class="w-full overflow-hidden select-none"
        [style.color]="accentHex()"
      >
        <div class="pos-landing-marquee-track">
          <div class="flex shrink-0 items-center gap-8 pr-8">
            @for (item of repeats; track item) {
              <span
                class="text-[clamp(2rem,5.2vw,4.25rem)] leading-none font-semibold tracking-[-0.03em] whitespace-nowrap uppercase"
              >
                {{ text() }}
              </span>
              <span
                class="inline-block size-2.5 shrink-0 rounded-full opacity-55"
                [style.backgroundColor]="accentHex()"
              ></span>
            }
          </div>
          <div
            data-marquee-duplicate="true"
            class="flex shrink-0 items-center gap-8 pr-8"
          >
            @for (item of repeats; track item) {
              <span
                class="text-[clamp(2rem,5.2vw,4.25rem)] leading-none font-semibold tracking-[-0.03em] whitespace-nowrap uppercase"
              >
                {{ text() }}
              </span>
              <span
                class="inline-block size-2.5 shrink-0 rounded-full opacity-55"
                [style.backgroundColor]="accentHex()"
              ></span>
            }
          </div>
        </div>
      </div>
    </div>
  `,
})
export class LandingMarqueeEyebrow {
  readonly text = input.required<string>();
  readonly accentHex = input<string>('#38BDF8');
  protected readonly repeats = MARQUEE_REPEATS;
}
