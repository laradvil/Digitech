# Posisu Agent Contract

Posisu is a multi-workspace POS application.
**MUST** and **NEVER** rules are mandatory.

## 0. Auth-first refactor gate

- The current planning source of truth is [`docs/roadmap/README.md`](./docs/roadmap/README.md), with Phase 00 defined in [`docs/roadmap/00-Auth/PLAN.md`](./docs/roadmap/00-Auth/PLAN.md).
- MUST complete and review every Phase 00 checklist item and exit criterion before starting implementation or planning implementation of any non-Auth business flow. Former checklists are archived as historical context and MUST NOT be used to bypass this gate.
- MUST finish the Phase 00 backend checklist and obtain approval of its backend freeze gate before beginning frontend Auth flow implementation.
- MUST keep frontend features behind the provider-neutral contracts in [`docs/roadmap/00-Auth/CONTRACT.md`](./docs/roadmap/00-Auth/CONTRACT.md); Firebase/provider details belong behind the approved backend boundary.
- Existing application behavior may be inspected to understand migration impact, but it is not the specification for the from-scratch refactor.

## 1. Before editing

1. Read this entire contract.
2. Load the required skills for the work:

   | Work | Skill |
   | --- | --- |
   | Angular | `angular-developer` |
   | TypeScript | `typescript-advanced-types` |
   | Schemas and validation | `zod` |

3. Before writing implementation code, output a **Contract Compliance** note confirming:
   - Reuse order: shared UI → global classes and tokens → Tailwind → custom class (only if allowed by §3).
   - Tailwind CSS v4 is the primary styling method.
   - Any custom CSS meets §3.

## 2. Reuse and UI

- MUST reuse or extend existing feature, UI, domain and data-access abstractions before creating new ones.
- MUST follow the composition and interaction patterns of the [Orders page](./libs/console/feature/orders/src/index.ts).
- Use these shared primitives where they fit: `PageHeader`, `EmptyState`, `LoadingState`, `StatusBadge`, `PosToneDirective`, `PosCyberSurfaceDirective`, `PosInteractiveCardDirective`, `PosCascadeItemDirective`.
- Shared UI lives in `libs/shared/ui` and `libs/console/ui`.

### Visual language

- MUST keep the cyberpunk / Steam Big Picture style, including ripple and glow effects.
- NEVER replace it with browser defaults or a generic admin template.
- MUST build a clear visual hierarchy.
- MUST use `--pos-*` and `--mat-sys-*` tokens and the accent roles `kaya`, `sange`, `yasha`, `radiance`, `dagon` before adding values.
- NEVER scatter raw brand or status colors, or duplicate token values.

### Responsive and accessibility

- MUST be mobile-first and work on mobile, tablet and desktop.
- MUST support both user density settings: `loose` (Steam Big Picture) and `compact`.
- MUST preserve keyboard navigation, visible focus, screen-reader announcements and reduced motion.

## 3. Styling

- Use Tailwind CSS v4 utilities for all pages and features.
- Use the postfix important modifier (`absolute!`), NEVER the prefix form (`!absolute`).
- NEVER build class names with string interpolation.

**Custom class names**

| Location | Allowed? |
| --- | --- |
| Shared UI components and primitives | Yes |
| Page or feature file of 90 lines or fewer | No |
| Page or feature file over 90 lines | Yes, if existing classes, tokens and utilities are not enough |

**Custom CSS** is allowed only for what utilities cannot express cleanly: selectors, pseudo-elements, keyframes, and third-party, CDK or Material integration. Keep component stylesheets minimal.

## 4. Angular

- MUST use Angular LTS standalone components and current project conventions.
- Prefer `signal` and `computed` for reactive state.
- Keep components focused. Lazy-load where the feature architecture already does.
- Keep repository boundaries provider-neutral.
- Use Angular routes for pages.
- Use signal forms or reactive forms for validation state.

### Angular Material

- MUST use Material for controls, form fields, menus, dialogs, overlays, navigation, tables and loading states.
- Each standalone component MUST import the Material modules it uses.

| Need | Use |
| --- | --- |
| Text, number, search, quantity input | `matFormField` + `matInput` |
| Binary attestation | `mat-checkbox` |
| Selection | `mat-select` or `mat-radio-button` |
| Action | `matButton` or `matIconButton` |
| Dialog or overlay | `MatDialog` |
| Loading | Material progress indicator or shared loading primitive |

- Native controls are allowed only inside a Material control, or for browser features Material cannot express cleanly. NEVER build standalone native equivalents.
- MUST keep Material semantics and behavior: labels, validation, keyboard, screen reader, focus, hover, ripple, disabled.
- NEVER recreate Material control styling with custom borders, shadows, focus rings or states. Custom CSS may only adjust geometry or overlay integration.

## 5. Types and validation

- MUST use strict TypeScript.
- Prefer `unknown` over `any`. Narrow errors safely. Avoid unnecessary assertions.
- Use discriminated unions and focused interfaces for UI and repository state where they improve narrowing.
- Keep provider implementations behind the existing abstract repository contracts.
- MUST validate external and provider input with Zod `safeParse()` or `parseOrThrow`.
- Export each shared Zod schema with its inferred type. Infer types from schemas where applicable.
- Keep shared shapes and validation messages in shared domain modules.
- Validate once per operation, unless another boundary needs its own trust check.

## 6. Verification

- NEVER run build, lint or tests as part of feature implementation. The local developer runs them and confirms the checklist.
- Mark a checklist item complete only after the developer reports that build, lint and tests pass.
- MUST preserve existing behavior and targeted console verification requirements.
