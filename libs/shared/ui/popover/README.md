# `@pos/popover`

Standalone, accessible Angular CDK popover library supporting dynamic content portals, multiple trigger modes, optional panel resizing, `light` / `dark` / `system` (`auto`) themes, and custom color accents.

## Entry Points

- `@pos/popover` — core `PosPopoverDirective`, `PosPopoverSurfaceComponent`, schemas, and types.
- `@pos/popover/playground` — optional route-attachable playground (`posPopoverPlaygroundRoutes` and `PosPopoverPlaygroundComponent`).

## Quick Usage

```html
<button
  type="button"
  posPopover="Hello from @pos/popover!"
  posPopoverPlacement="bottom"
  posPopoverTrigger="click"
  posPopoverTheme="system"
  posPopoverAccent="#00e5ff"
  [posPopoverResizable]="true"
>
  Open Popover
</button>
```

## Theme Modes & Custom Color Accents

- `posPopoverTheme`: `'auto' | 'system' | 'light' | 'dark'` (`'auto'` and `'system'` follow `color-scheme: light dark`, `prefers-color-scheme`, and `--mat-sys-*` tokens when available).
- `posPopoverAccent`: any CSS color string (for example `'#00e5ff'`, `'#f43f5e'`, or `'var(--pos-sys-sange)'`), or scope `--pos-popover-accent` via CSS on the host or an ancestor container.

### Supported CSS Custom Properties

- `--pos-popover-surface`
- `--pos-popover-foreground`
- `--pos-popover-muted`
- `--pos-popover-border` / `--pos-popover-border-color`
- `--pos-popover-accent` / `--pos-popover-on-accent` / `--pos-popover-accent-soft`
- `--pos-popover-radius`
- `--pos-popover-padding`
- `--pos-popover-shadow`
- `--pos-popover-z-index`
- `--pos-popover-min-width` / `--pos-popover-max-width`
- `--pos-popover-min-height` / `--pos-popover-max-height`
- `--pos-popover-handle-color`
- `--pos-popover-focus-ring`
- `--pos-popover-font-family`

## Route-Attachable Playground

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
