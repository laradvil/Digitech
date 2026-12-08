# Project Posisu Landing Contract (`@app/landing`)

## Mandatory Agent Gate (Fresh Sessions & Pre-Edit)

- **Read first:** Before creating or modifying any files, read this entire contract.
- **Pre-edit declaration:** Before writing implementation code, output a brief **Contract Compliance** note confirming:
  1. All page and feature components use Tailwind CSS v4 utility classes as their primary styling mechanism.
  2. Zero custom CSS class names are introduced for pages or features—custom class names are restricted strictly to reusable shared UI components/primitives (`libs/shared/ui` / `libs/console/ui` / `libs/landing/ui`).
  3. Any non-utility CSS is strictly scoped to genuine selectors, pseudo-elements, keyframe animations, or third-party/CDK/Material integration hooks that Tailwind utilities cannot express.

## Verification Ownership

- Feature implementation does not include build, lint, or test execution.
- After implementation, leave verification and the checklist confirmation to the local developer.
- Only mark a checklist item complete after the developer reports local build, lint, and test results that pass.
- Preserve existing behavior and targeted console verification requirements.

## Implementation Standards

### Angular

- Must use `angular-developer` skill.
- Follow Angular 22 standalone-component patterns and modern signal APIs (`signal()`, `computed()`, `effect()`, `input()`, `output()`, `model()`, `viewChild()`, `inject()`, `DestroyRef`).
- Prefer `@Service()` (consistent with workspace core/shared services) or root-provided services with `inject()`.
- Keep features lazy-loaded and isolated from `surface:console` / `scope:console`.
- Reuse `libs/shared/ui`, `@pos/popover`, and `libs/shared/styles` before creating new abstractions.
- **Tailwind-first styling rule:** Enforce Tailwind CSS v4 utility classes across all landing pages and features (`apps/landing`, `libs/landing/feature/*`). Never introduce custom class names on pages or features. Custom class names and scoped stylesheets belong strictly inside reusable UI primitives (`libs/landing/ui`, `libs/shared/ui`) and only for pseudo-elements, keyframes, genuine selectors, or library hooks that utilities cannot express.
- Preserve keyboard navigation, visible focus rings, ARIA landmarks/labels, and `prefers-reduced-motion: reduce` support across all animations, marquees, eye trackers, smooth scrolling, and buddy cursors.

### TypeScript & Schema Validation

- Must use `typescript-advanced-types` and `zod` skills.
- Keep strict TypeScript types (`unknown` over `any`, discriminated unions where appropriate, inferred types from Zod schemas).
- Validate external and content-bundle inputs with Zod `safeParse()` and export both schemas and inferred types from `libs/landing/data-access`.

### Monorepo Boundaries

- All `apps/landing` and `libs/landing/*` projects carry `scope:landing` and `surface:landing` tags and may depend only on `scope:landing` and `scope:shared` libraries.
