# `@pos/shared-ui-popover` Usages & Examples

Linked to the **Agent × Human Contract** in the `@pos/popover` masterplan:

- **Modern Angular & CDK Only:** Every example uses `input()`, `signal()`, `computed()`, `viewChild()`, `inject()`, `DestroyRef`, and `@angular/cdk/overlay`—no `@Input`, `@ViewChild`, `ngAfterViewInit`, `ngOnDestroy`, or legacy third-party directives.
- **Playground Integration:** Each example below maps to a standalone route-attachable playground demo so you can wire examples into the playground progressively as phases complete.
- **No Automated Verification by Agent:** Code examples are authored for you to run and verify locally in your Nx workspace.

---

## 1. Minimal

Renders a basic text popover anchored to a host element.

```ts
import { Component } from '@angular/core';
import { PosPopoverDirective } from '@pos/popover';

@Component({
  selector: 'pos-example-minimal',
  imports: [PosPopoverDirective],
  template: `
    <button
      type="button"
      matButton="filled"
      posPopover="Hi, I'm popover!"
      posPopoverPlacement="bottom"
    >
      Open Popover
    </button>
  `,
})
export class PosExampleMinimalComponent {}
```

---

## 2. Placements (`top`, `right`, `bottom`, `left`)

Positions the popover surface relative to the host using CDK `FlexibleConnectedPositionStrategy` with edge collision handling.

```ts
import { Component } from '@angular/core';
import { PosPopoverDirective } from '@pos/popover';

@Component({
  selector: 'pos-example-placements',
  imports: [PosPopoverDirective],
  template: `
    <div class="flex flex-wrap gap-3">
      <button
        type="button"
        matButton="outlined"
        posPopover="Bottom Popover!"
        posPopoverPlacement="bottom"
      >
        Bottom
      </button>
      <button
        type="button"
        matButton="outlined"
        posPopover="Right Popover!"
        posPopoverPlacement="right"
      >
        Right
      </button>
      <button
        type="button"
        matButton="outlined"
        posPopover="Left Popover!"
        posPopoverPlacement="left"
      >
        Left
      </button>
      <button
        type="button"
        matButton="outlined"
        posPopover="Top Popover!"
        posPopoverPlacement="top"
      >
        Top
      </button>
    </div>
  `,
})
export class PosExamplePlacementsComponent {}
```

---

## 3. Available Triggers (`click`, `hover`, `hint`, `noop`)

Demonstrates interactive and lightweight trigger modes for opening and closing the popover.

```ts
import { Component } from '@angular/core';
import { PosPopoverDirective } from '@pos/popover';

@Component({
  selector: 'pos-example-triggers',
  imports: [PosPopoverDirective],
  template: `
    <div class="flex flex-wrap gap-3">
      <button
        type="button"
        matButton="tonal"
        posPopover="Click Mode"
        posPopoverTrigger="click"
        posPopoverPlacement="bottom"
      >
        Click Mode
      </button>

      <button
        type="button"
        matButton="tonal"
        posPopover="Hint Mode"
        posPopoverTrigger="hint"
        posPopoverPlacement="bottom"
      >
        Hint Mode
      </button>

      <button
        type="button"
        matButton="tonal"
        posPopover="Hover Mode"
        posPopoverTrigger="hover"
        posPopoverPlacement="bottom"
      >
        Hover Mode
      </button>
    </div>
  `,
})
export class PosExampleTriggersComponent {}
```

---

## 4. Manual Control (`open()`, `close()`, `toggle()`)

Uses `viewChild(PosPopoverDirective)` and `posPopoverTrigger="noop"` for explicit imperative control from component logic.

```ts
import { Component, viewChild } from '@angular/core';
import { PosPopoverDirective } from '@pos/popover';

@Component({
  selector: 'pos-example-manual-trigger',
  imports: [PosPopoverDirective],
  template: `
    <input
      type="text"
      placeholder="Enter your username"
      posPopover="Username is already taken"
      posPopoverTrigger="noop"
      posPopoverPlacement="bottom"
    />

    <div class="mt-3 flex gap-2">
      <button type="button" matButton="filled" (click)="open()">
        Open Popover
      </button>
      <button type="button" matButton="outlined" (click)="close()">
        Close Popover
      </button>
      <button type="button" matButton="text" (click)="toggle()">
        Toggle Popover
      </button>
    </div>
  `,
})
export class PosExampleManualTriggerComponent {
  private readonly popover = viewChild.required(PosPopoverDirective);

  open(): void {
    this.popover().open();
  }

  close(): void {
    this.popover().close();
  }

  toggle(): void {
    this.popover().toggle();
  }
}
```

---

## 5. Runtime Change with Dynamic Components & `TemplateRef`

Swaps between dynamic components (`Type<unknown>`), `TemplateRef<unknown>`, and plain text at runtime using signals and `DestroyRef` for timer cleanup without `ngAfterViewInit` or `ngOnDestroy`.

```ts
import {
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
  TemplateRef,
  Type,
  viewChild,
} from '@angular/core';
import {
  PosPopoverContent,
  PosPopoverDirective,
  PosPopoverPlacement,
  PosPopoverTrigger,
} from '@pos/popover';

@Component({
  selector: 'pos-popover-tabs-demo',
  template: `<div class="text-sm font-medium">Dynamic Tabs Component</div>`,
})
export class PosPopoverTabsDemoComponent {}

@Component({
  selector: 'pos-popover-list-demo',
  template: `<ul class="list-disc pl-4 text-sm">
    <li>Item A</li>
    <li>Item B</li>
  </ul>`,
})
export class PosPopoverListDemoComponent {}

@Component({
  selector: 'pos-example-dynamic-runtime',
  imports: [PosPopoverDirective],
  template: `
    <ng-template #tabsTpl>
      <div class="text-sm">TemplateRef: Tabs View</div>
    </ng-template>

    <ng-template #listTpl>
      <div class="text-sm">TemplateRef: List View</div>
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
    const order: PosPopoverPlacement[] = ['bottom', 'right', 'top', 'left'];
    const next = order[(order.indexOf(this.placement()) + 1) % order.length];
    this.placement.set(next);
  }

  cycleTrigger(): void {
    const order: PosPopoverTrigger[] = ['click', 'hover', 'hint', 'noop'];
    const next = order[(order.indexOf(this.trigger()) + 1) % order.length];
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
    if (this.intervalId !== null) return;
    this.isCycling.set(true);
    const items = this.candidates();
    this.intervalId = setInterval(() => {
      const randomItem = items[Math.floor(Math.random() * items.length)];
      this.activeContent.set(randomItem);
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
```

---

## 6. Resizable Panel & Standalone CSS Tokens (`light` / `dark` / `system`)

Enables panel resizing via `[posPopoverResizable]="true"` and customizes `--pos-popover-*` tokens or theme modes (`'auto' | 'light' | 'dark'`).

```ts
import { Component, signal } from '@angular/core';
import { PosPopoverDirective, PosPopoverTheme } from '@pos/popover';

@Component({
  selector: 'pos-example-resizable-theme',
  imports: [PosPopoverDirective],
  styles: `
    .custom-popover-host {
      --pos-popover-radius: 12px;
      --pos-popover-padding: 16px;
      --pos-popover-min-width: 220px;
      --pos-popover-max-width: 560px;
    }
  `,
  template: `
    <div class="mb-3 flex gap-2">
      <button type="button" matButton="outlined" (click)="theme.set('auto')">
        System (Auto)
      </button>
      <button type="button" matButton="outlined" (click)="theme.set('light')">
        Light
      </button>
      <button type="button" matButton="outlined" (click)="theme.set('dark')">
        Dark
      </button>
    </div>

    <button
      type="button"
      matButton="filled"
      class="custom-popover-host"
      posPopover="Drag the edge handle to resize this panel."
      posPopoverPlacement="bottom"
      [posPopoverResizable]="true"
      [posPopoverTheme]="theme()"
    >
      Resizable Popover ({{ theme() }})
    </button>
  `,
})
export class PosExampleResizableThemeComponent {
  protected readonly theme = signal<PosPopoverTheme>('auto');
}
```

---

## 7. Route-Attachable Playground Wiring

Mounts the playground routes under any application route in your Nx app.

```ts
import { Routes } from '@angular/router';

export const APP_ROUTES: Routes = [
  {
    path: 'popover-playground',
    loadChildren: () =>
      import('@pos/popover/playground').then(
        (m) => m.posPopoverPlaygroundRoutes,
      ),
  },
];
```
