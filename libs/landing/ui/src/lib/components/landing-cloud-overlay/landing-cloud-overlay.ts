import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'pos-landing-cloud-overlay',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      aria-hidden="true"
      class="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_72%_20%,color-mix(in_srgb,var(--pos-sys-kaya)_24%,transparent)_0%,transparent_46%),radial-gradient(ellipse_at_28%_68%,color-mix(in_srgb,var(--pos-landing-friends)_16%,transparent)_0%,transparent_48%),radial-gradient(ellipse_at_50%_42%,rgba(0,0,0,0.46)_0%,rgba(0,0,0,0.22)_58%,transparent_82%),linear-gradient(180deg,rgba(0,0,0,0.28)_0%,rgba(0,0,0,0.32)_48%,rgba(0,0,0,0.62)_100%)]"
    ></div>
  `,
})
export class LandingCloudOverlay {}
