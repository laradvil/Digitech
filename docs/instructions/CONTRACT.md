# Project Posisu Development Contract

## Mandatory Agent Gate (Fresh Sessions & Pre-Edit)

- **Read first:** Before creating or modifying any files, read this entire contract.
- **Pre-edit declaration:** Before writing implementation code, output a brief **Contract Compliance** note confirming:
  1. All page and feature components use Tailwind CSS v4 utility classes as their primary styling mechanism.
  2. Zero custom CSS class names are introduced for pages or features—custom class names are restricted strictly to reusable shared UI components/primitives (`libs/shared/ui` / `libs/console/ui`).
  3. Any non-utility CSS is strictly scoped to genuine selectors, pseudo-elements, keyframe animations, or third-party/CDK/Material integration hooks that Tailwind utilities cannot express.

## Verification Ownership

- Feature implementation does not include build, lint, or test execution.
- After implementation, leave verification and the checklist confirmation to the local developer.
- Only mark a checklist item complete after the developer reports local build, lint, and test results that pass.
- Preserve existing behavior and targeted console verification requirements.

## Implementation Standards

### Angular

- Must use `angular-developer` skill.
- Follow Angular 22 standalone-component patterns and current project conventions.
- Prefer signals and computed values for reactive state.
- Keep components focused, lazy where established by the feature architecture, and provider-neutral at repository boundaries.
- Reuse existing feature, UI, domain, and data-access abstractions before introducing new ones.
- Preserve mobile-first responsive behavior, keyboard navigation, visible focus, accessibility announcements, and reduced-motion support.
- Use Angular Material for interactive controls, form fields, menus, dialogs, overlays, navigation, tables, and loading states.
- Every standalone screen must import the Material modules it uses. Keep Material labels, validation, keyboard behavior, screen-reader behavior, focus, hover, ripple, and disabled behavior intact.
- Use `matFormField`/`matInput` for text, number, search, and quantity fields; `mat-checkbox` for binary attestations; `mat-select` or `mat-radio-button` for selection; and `matButton`/`matIconButton` for actions. Use `MatDialog` for dialogs and overlays; use Angular routes for pages.
- Use signal forms or reactive forms for validation state. Loading states use Material progress indicators or established shared loading primitives.
- Native controls are allowed only for browser primitives Material cannot express cleanly, or inside an existing Material control. Do not build standalone native equivalents.
- **Tailwind-first styling rule:** Enforce Tailwind CSS v4 utility classes as the main styling mechanism across **all pages and features**. **Do not create custom class names for pages or features.** Custom class names are permitted **only** inside reusable shared UI components/primitives.
- Keep component stylesheets minimal and restricted to genuine selectors, pseudo-elements, animations, or Material/CDK/library integration hooks that Tailwind utilities cannot express cleanly. Do not construct class names through string interpolation.
- Never recreate Material control styling with raw borders, shadows, focus rings, or custom native states. Custom CSS may adjust geometry or overlay integration but must preserve Material semantics and behavior.
- Maintain loose (Steam Big Picture mode) and compact density compatibility, visible focus, reduced motion, and the `--pos-*`/`--mat-sys-*` token system.

### TypeScript

- Must use `typescript-advanced-types` skill.
- Keep strict TypeScript types and infer types from Zod schemas where applicable.
- Prefer `unknown` over `any`, narrow error values safely, and avoid unnecessary assertions.
- Use discriminated unions and focused interfaces for UI/repository state when they improve narrowing.
- Keep provider implementations behind existing abstract repository contracts.

### Type Schema

- Must use `zod` skill.
- Validate external and provider-boundary input with Zod `safeParse()` or existing `parseOrThrow` helpers.
- Export both Zod schemas and inferred types for shared contracts.
- Keep validation messages and shape definitions centralized in shared domain modules.
- Do not validate the same value repeatedly across one operation unless the boundary requires independent trust enforcement.

## Design System (VERY IMPORTANT)

### Required before building or changing a screen

- I want ripple, glows, cyberpunk, steam big picture mode (Do not violate this).
- Responsive layout on mobile/Tablet/Desktop UI/UX.
- Inspect [Orders Page](../../libs/console/feature/orders/src/index.ts) for reach UI/UX references.
. Follow their established composition and interaction patterns;
- Extend or reuse existing reusable components before creating another component.
- Reuse shared primitives and directives for recurring treatments, including `PageHeader`, `EmptyState`, `LoadingState`, `StatusBadge`, `PosToneDirective`, `PosCyberSurfaceDirective`, `PosInteractiveCardDirective`, and `PosCascadeItemDirective` where they fit.
- Build a deliberate visual hierarchy with Tailwind v4 utilities.
- Use existing `--pos-*` and `--mat-sys-*` tokens and semantic accent roles (`kaya`, `sange`, `yasha`, `radiance`, `dagon`) via Tailwind/tokens before adding values.
- Do not scatter raw brand/status colors or duplicate token values
- Preserve the Steam Big Picture and cyberpunk vibe direction.
- Support both Loose|Compact density as user's preference.
- Do not replace the established visual language with default browser styling or a generic admin template.
- Do not introduce new custom class names on pages or features. Use any available global class names and css tokens, then fallback to tailwind.
- Keep new custom CSS and new named classes scoped strictly to reusable shared UI components or genuine selectors, pseudo-elements, animations, or integrations that utilities cannot express.

## Access Control Contract

- Phase 10 replaces the shipped `UserRoleSchema` enum and static capability map with validated, provider-neutral roles, resources, actions, grants, and user-role assignments; remove parallel static (`ROLE_CAPABILITIES` / `hasCapability`) authorization sources after migration.
- `RoleAccessService` and `*posAccessFor` remain UI conveniences, but must consume the shared workspace-aware authorization evaluator. Route guards, stores, and repository/provider boundaries must independently revalidate the actor, active `workspaceId`, and effective grants; never treat route guards or hidden controls as authorization.

