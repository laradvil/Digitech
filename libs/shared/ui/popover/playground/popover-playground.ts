import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { ActivatedRoute } from '@angular/router';

import { PosExampleDynamicRuntimeComponent } from './examples/example-dynamic-runtime';
import { PosExampleManualTriggerComponent } from './examples/example-manual-trigger';
import { PosExampleMinimalComponent } from './examples/example-minimal';
import { PosExamplePlacementsComponent } from './examples/example-placements';
import { PosExampleResizableThemeComponent } from './examples/example-resizable-theme';
import { PosExampleTriggersComponent } from './examples/example-triggers';

export type PosPopoverPlaygroundScenario =
  | 'all'
  | 'minimal'
  | 'placements'
  | 'triggers'
  | 'manual'
  | 'dynamic'
  | 'resizable-theme';

interface ScenarioTab {
  readonly id: PosPopoverPlaygroundScenario;
  readonly label: string;
}

const SCENARIO_TABS: readonly ScenarioTab[] = [
  { id: 'all', label: 'All Scenarios' },
  { id: 'minimal', label: 'Minimal' },
  { id: 'placements', label: 'Placements' },
  { id: 'triggers', label: 'Triggers' },
  { id: 'manual', label: 'Manual Control' },
  { id: 'dynamic', label: 'Dynamic Runtime' },
  { id: 'resizable-theme', label: 'Resizable, Theme & Accents' },
];

/**
 * Route-attachable standalone playground showcasing every `@pos/popover` feature.
 */
@Component({
  selector: 'pos-popover-playground',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatButton,
    PosExampleMinimalComponent,
    PosExamplePlacementsComponent,
    PosExampleTriggersComponent,
    PosExampleManualTriggerComponent,
    PosExampleDynamicRuntimeComponent,
    PosExampleResizableThemeComponent,
  ],
  template: `
    <div class="mx-auto flex w-full max-w-5xl flex-col gap-6 p-6">
      <header class="flex flex-col gap-2">
        <h1 class="m-0 text-2xl font-bold tracking-tight">
          Popover Playground
        </h1>
        <p class="m-0 text-sm opacity-75">
          Standalone CDK popover supporting dynamic portals, triggers, resize
          handles, light/dark/system modes, and custom color accents.
        </p>
      </header>

      <nav
        aria-label="Popover playground scenarios"
        class="flex flex-wrap gap-2 border-b border-current/15 pb-4"
      >
        @for (tab of scenarioTabs; track tab.id) {
          <button
            type="button"
            [matButton]="activeScenario() === tab.id ? 'filled' : 'outlined'"
            (click)="activeScenario.set(tab.id)"
          >
            {{ tab.label }}
          </button>
        }
      </nav>

      <div class="grid grid-cols-1 gap-6">
        @if (isVisible('minimal')) {
          <section
            class="rounded-xl border border-current/15 p-5"
            aria-label="Minimal popover example"
          >
            <h2 class="mt-0 mb-1 text-base font-semibold">1. Minimal</h2>
            <p class="mt-0 mb-4 text-xs opacity-75">
              Basic text popover anchored to a host element.
            </p>
            <pos-example-minimal />
          </section>
        }

        @if (isVisible('placements')) {
          <section
            class="rounded-xl border border-current/15 p-5"
            aria-label="Placements popover example"
          >
            <h2 class="mt-0 mb-1 text-base font-semibold">
              2. Placements (top, right, bottom, left)
            </h2>
            <p class="mt-0 mb-4 text-xs opacity-75">
              Flexible connected positioning with automatic viewport collision
              fallbacks.
            </p>
            <pos-example-placements />
          </section>
        }

        @if (isVisible('triggers')) {
          <section
            class="rounded-xl border border-current/15 p-5"
            aria-label="Triggers popover example"
          >
            <h2 class="mt-0 mb-1 text-base font-semibold">
              3. Triggers (click, hover, hint)
            </h2>
            <p class="mt-0 mb-4 text-xs opacity-75">
              Click toggle with outside dismiss, pointer-safe hover delay, and
              lightweight hint hover/focus.
            </p>
            <pos-example-triggers />
          </section>
        }

        @if (isVisible('manual')) {
          <section
            class="rounded-xl border border-current/15 p-5"
            aria-label="Manual trigger popover example"
          >
            <h2 class="mt-0 mb-1 text-base font-semibold">
              4. Manual Control (noop + open/close/toggle)
            </h2>
            <p class="mt-0 mb-4 text-xs opacity-75">
              Imperative control via viewChild(PosPopoverDirective).
            </p>
            <pos-example-manual-trigger />
          </section>
        }

        @if (isVisible('dynamic')) {
          <section
            class="rounded-xl border border-current/15 p-5"
            aria-label="Dynamic runtime popover example"
          >
            <h2 class="mt-0 mb-1 text-base font-semibold">
              5. Runtime Dynamic Components, TemplateRef &amp; Text
            </h2>
            <p class="mt-0 mb-4 text-xs opacity-75">
              Live swapping between Type&lt;unknown&gt;, TemplateRef, and plain
              strings plus runtime placement/trigger changes.
            </p>
            <pos-example-dynamic-runtime />
          </section>
        }

        @if (isVisible('resizable-theme')) {
          <section
            class="rounded-xl border border-current/15 p-5"
            aria-label="Resizable, theme and custom accent popover example"
          >
            <h2 class="mt-0 mb-1 text-base font-semibold">
              6. Resizable Panel, Theme Modes &amp; Custom Color Accents
            </h2>
            <p class="mt-0 mb-4 text-xs opacity-75">
              Pointer-driven edge/corner resizing, light/dark/system modes,
              custom accent colors, and scoped CSS tokens.
            </p>
            <pos-example-resizable-theme />
          </section>
        }
      </div>
    </div>
  `,
})
export class PosPopoverPlaygroundComponent {
  private readonly route = inject(ActivatedRoute, { optional: true });
  private readonly destroyRef = inject(DestroyRef);

  protected readonly scenarioTabs = SCENARIO_TABS;
  protected readonly activeScenario =
    signal<PosPopoverPlaygroundScenario>('all');

  constructor() {
    this.route?.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        const scenario = params.get('scenario');
        const matched = SCENARIO_TABS.find((tab) => tab.id === scenario);
        if (matched) {
          this.activeScenario.set(matched.id);
        }
      });
  }

  protected isVisible(
    scenario: Exclude<PosPopoverPlaygroundScenario, 'all'>,
  ): boolean {
    const active = this.activeScenario();
    return active === 'all' || active === scenario;
  }
}
