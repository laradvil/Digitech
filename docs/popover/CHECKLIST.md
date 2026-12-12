# `@pos/shared-ui-popover` Checklist

## Phase 1: Nx Workspace, Playground Route & Core Overlay

Sets up the `pos` library and a route-attachable playground in the Nx workspace, then wires `[posPopover]` to `@angular/cdk/overlay` for `top`, `right`, `bottom`, and `left` placements.

- Scaffold the `pos-popover` library and a route-attachable playground feature in the latest Nx workspace. [ ]
- Export public symbols (`PosPopoverDirective`, `PosPopoverSurfaceComponent`, placement/trigger/theme types, and playground routes/component). [ ]
- Implement `PosPopoverDirective` (`exportAs: 'posPopover'`) with signal inputs, `isOpen` signal, `open()`/`close()`/`toggle()`, and `DestroyRef` cleanup. [ ]
- Render `PosPopoverSurfaceComponent` via CDK `OverlayRef` using `FlexibleConnectedPositionStrategy` for `top`, `right`, `bottom`, and `left` with edge collision handling. [ ]
- Add a base playground route shell (`posPopoverPlaygroundRoutes`) that can be mounted under any application route. [ ]

## Phase 2: Dynamic Content & Trigger Modes

Adds runtime rendering for strings, `TemplateRef<unknown>`, and dynamic `Type<unknown>` components alongside `click`, `hover`, `hint`, and `noop` triggers.

- Render plain `string`, `TemplateRef<unknown>` (`TemplatePortal`), and dynamic components (`Type<unknown>` via `ComponentPortal`) with clean runtime swapping and disposal. [ ]
- Implement `click` (toggle + outside-click close), `hover` (pointer-safe open/close delay into panel), `hint` (lightweight hover/focus), and `noop` (manual-only) triggers. [ ]
- Register and link minimal, placement, trigger, manual control, and dynamic content examples inside the route-attachable playground. [ ]

## Phase 3: Resizable Panel

Adds optional pointer-driven panel resizing bounded by CSS custom properties, viewport limits, and CDK overlay position updates.

- Render resize handles on `PosPopoverSurfaceComponent` when `[posPopoverResizable]="true"` and drive drags via pointer events with `DestroyRef` cleanup. [ ]
- Clamp width and height using `--pos-popover-min-width`, `--pos-popover-max-width`, `--pos-popover-min-height`, `--pos-popover-max-height`, and viewport bounds. [ ]
- Call `overlayRef.updatePosition()` on resize changes and expose an optional size output signal/event. [ ]
- Connect a resizable panel example to the playground. [ ]

## Phase 4: Standalone CSS Tokens & Theme Modes

Defines standalone `--pos-popover-*` CSS custom properties integrated with Angular Material tokens and supporting `light`, `dark`, and `system` (`auto`) modes.

- Define standalone `--pos-popover-*` custom properties for surface, foreground, border, radius, padding, shadow, z-index, and size limits with Angular Material fallbacks. [ ]
- Support `light`, `dark`, and `system` (`auto` via `color-scheme: light dark` and `prefers-color-scheme`) modes plus scoped per-host/container overrides. [ ]
- Connect a theme and CSS token override example to the playground. [ ]

## Phase 5: Accessibility & Playground Polish

Adds ARIA/keyboard accessibility and completes playground navigation and scenario coverage across all specs.

- Set `aria-expanded` on hosts, appropriate ARIA roles/attributes on the surface, and `Escape` key dismissal where applicable. [ ]
- Finalize playground routing and example switcher covering every spec and runtime scenario. [ ]
