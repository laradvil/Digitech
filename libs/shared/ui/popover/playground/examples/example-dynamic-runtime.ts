import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
  TemplateRef,
  Type,
  viewChild,
} from '@angular/core';
import { MatButton } from '@angular/material/button';
// These imports intentionally cross packaged entry points within this library.
import {
  PosPopoverContent,
  PosPopoverDirective,
  PosPopoverPlacement,
  PosPopoverTrigger,
} from '@pos/popover';

@Component({
  selector: 'pos-popover-tabs-demo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col gap-1 text-sm">
      <div class="font-semibold">Dynamic Tabs Component</div>
      <div class="opacity-75">Rendered via CDK ComponentPortal</div>
    </div>
  `,
})
export class PosPopoverTabsDemoComponent {}

@Component({
  selector: 'pos-popover-list-demo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul class="m-0 list-disc pl-4 text-sm">
      <li>Item A</li>
      <li>Item B</li>
      <li>Item C</li>
    </ul>
  `,
})
export class PosPopoverListDemoComponent {}

@Component({
  selector: 'pos-example-dynamic-runtime',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButton, PosPopoverDirective],
  template: `
    <ng-template #tabsTpl>
      <div class="text-sm font-medium">TemplateRef: Tabs View</div>
    </ng-template>

    <ng-template #listTpl>
      <div class="text-sm font-medium">TemplateRef: List View</div>
    </ng-template>

    <div class="mb-3 flex flex-wrap gap-2">
      <button
        type="button"
        matButton="outlined"
        (click)="setContent(tabsComponent)"
      >
        Tabs Component
      </button>
      <button
        type="button"
        matButton="outlined"
        (click)="setContent(listComponent)"
      >
        List Component
      </button>
      <button
        type="button"
        matButton="outlined"
        (click)="setContent(tabsTemplate())"
      >
        Tabs TemplateRef
      </button>
      <button
        type="button"
        matButton="outlined"
        (click)="setContent(listTemplate())"
      >
        List TemplateRef
      </button>
      <button
        type="button"
        matButton="outlined"
        (click)="setContent('Hello World')"
      >
        String Text
      </button>
    </div>

    <div class="mb-4 flex flex-wrap gap-2">
      <button type="button" matButton="tonal" (click)="toggleAutoCycle()">
        {{ isCycling() ? 'Stop Runtime Change' : 'Start Runtime Change' }}
      </button>
      <button type="button" matButton="text" (click)="cyclePlacement()">
        Placement: {{ placement() }}
      </button>
      <button type="button" matButton="text" (click)="cycleTrigger()">
        Trigger: {{ trigger() }}
      </button>
    </div>

    <button
      type="button"
      matButton="filled"
      [posPopover]="activeContent()"
      [posPopoverPlacement]="placement()"
      [posPopoverTrigger]="trigger()"
    >
      Dynamic Popover Target
    </button>
  `,
})
export class PosExampleDynamicRuntimeComponent {
  private readonly destroyRef = inject(DestroyRef);

  private readonly tabsTemplate =
    viewChild.required<TemplateRef<unknown>>('tabsTpl');
  private readonly listTemplate =
    viewChild.required<TemplateRef<unknown>>('listTpl');

  protected readonly tabsComponent: Type<unknown> = PosPopoverTabsDemoComponent;
  protected readonly listComponent: Type<unknown> = PosPopoverListDemoComponent;

  protected readonly activeContent = signal<PosPopoverContent>(
    this.listComponent,
  );
  protected readonly placement = signal<PosPopoverPlacement>('bottom');
  protected readonly trigger = signal<PosPopoverTrigger>('click');
  protected readonly isCycling = signal(false);

  private intervalId: ReturnType<typeof setInterval> | null = null;

  private readonly candidates = computed<PosPopoverContent[]>(() => [
    this.listComponent,
    this.tabsComponent,
    this.listTemplate(),
    this.tabsTemplate(),
    'Hello World',
  ]);

  constructor() {
    this.destroyRef.onDestroy(() => this.stopRuntimeChange());
  }

  setContent(next: PosPopoverContent): void {
    this.activeContent.set(next);
  }

  cyclePlacement(): void {
    const order: readonly PosPopoverPlacement[] = [
      'bottom',
      'right',
      'top',
      'left',
    ];
    const next =
      order[(order.indexOf(this.placement()) + 1) % order.length] ?? 'bottom';
    this.placement.set(next);
  }

  cycleTrigger(): void {
    const order: readonly PosPopoverTrigger[] = [
      'click',
      'hover',
      'hint',
      'noop',
    ];
    const next =
      order[(order.indexOf(this.trigger()) + 1) % order.length] ?? 'click';
    this.trigger.set(next);
  }

  toggleAutoCycle(): void {
    if (this.isCycling()) {
      this.stopRuntimeChange();
    } else {
      this.startRuntimeChange();
    }
  }

  startRuntimeChange(): void {
    if (this.intervalId !== null) {
      return;
    }
    this.isCycling.set(true);
    const items = this.candidates();
    this.intervalId = setInterval(() => {
      const randomItem = items[Math.floor(Math.random() * items.length)];
      this.activeContent.set(randomItem ?? 'Hello World');
    }, 2000);
  }

  stopRuntimeChange(): void {
    if (this.intervalId !== null) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.isCycling.set(false);
  }
}
