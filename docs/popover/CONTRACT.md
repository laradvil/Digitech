# `@pos/shared-ui-popover` Contract

## Agent × Human Contract

- **Workspace & Stack:** Assume the latest Nx workspace using modern Angular APIs (`input()`, `output()`, `model()`, `signal()`, `computed()`, `effect()`, `viewChild()`, `inject()`, `DestroyRef`, `takeUntilDestroyed()`) and `@angular/cdk/overlay` + Angular Material tokens. Never use legacy `@Input`/`@Output`/`@ViewChild` or `ngOnDestroy` boilerplate.
- **Naming & Core Features:** Use the `pos` / `--pos-popover-` prefix across directives, components, types, and CSS tokens. Support `string`, `TemplateRef<unknown>`, and dynamic `Type<unknown>` content; `click`, `hover`, `hint`, and `noop` triggers plus manual `open()`, `close()`, `toggle()`; optional resize handles; and `light`, `dark`, and `system` (`auto`) modes.
- **Route-Attachable Playground:** Build a standalone example playground module/routes exported from the workspace so example demos can be attached to any route and wired up as features are completed.
- **Strict Phase Gate:** Complete only the active phase. Do not start the next phase unless explicitly instructed.
- **Human-Run Verification:** Never run lint, tests, or builds. Stop after implementation, update checklist items `[x]` only for completed work, and wait for local verification confirmation.
- **Phase Completion Format:** End each completed phase report with `current phases done/all total phase` (for example, `1/6`).

## Usage Examples

[Examples](./EXAMPLES.md)

## Task and Checklist

[Checklist](./CHECKLIST.md)

---
