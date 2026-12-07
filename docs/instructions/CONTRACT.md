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

- Follow Angular 22 standalone-component patterns and current project conventions.
- Prefer signals and computed values for reactive state.
- Keep components focused, lazy where established by the feature architecture, and provider-neutral at repository boundaries.
- Reuse existing feature, UI, domain, and data-access abstractions before introducing new ones.
- Preserve mobile-first responsive behavior, keyboard navigation, visible focus, accessibility announcements, and reduced-motion support.
- Use Angular Material for interactive controls, form fields, menus, dialogs, overlays, navigation, and loading states. Every standalone screen must import the Material modules it uses. Keep Material labels, validation, keyboard behavior, screen-reader behavior, focus, hover, ripple, and disabled behavior intact.
- Use `matFormField`/`matInput` for text, number, search, and quantity fields; `mat-checkbox` for binary attestations; `mat-select` or `mat-radio-button` for selection; and `matButton`/`matIconButton` for actions. Use `MatDialog` for dialogs and overlays; use Angular routes for pages.
- Use signal forms or reactive forms for validation state. Loading states use Material progress indicators or established shared loading primitives.
- Native controls are allowed only for browser primitives Material cannot express cleanly, or inside an existing Material control. Do not build standalone native equivalents.
- **Tailwind-first styling rule:** Enforce Tailwind CSS v4 utility classes as the main styling mechanism across **all pages and features**. **Do not create custom class names for pages or features.** Custom class names are permitted **only** inside reusable shared UI components/primitives.
- Keep component stylesheets minimal and restricted to genuine selectors, pseudo-elements, animations, or Material/CDK/library integration hooks that Tailwind utilities cannot express cleanly. Do not construct class names through string interpolation.
- Never recreate Material control styling with raw borders, shadows, focus rings, or custom native states. Custom CSS may adjust geometry or overlay integration but must preserve Material semantics and behavior.
- Maintain loose (Steam Big Picture mode) and compact density compatibility, visible focus, reduced motion, and the `--pos-*`/`--mat-sys-*` token system.

### TypeScript

- Keep strict TypeScript types and infer types from Zod schemas where applicable.
- Prefer `unknown` over `any`, narrow error values safely, and avoid unnecessary assertions.
- Use discriminated unions and focused interfaces for UI/repository state when they improve narrowing.
- Keep provider implementations behind existing abstract repository contracts.

### Zod

- Validate external and provider-boundary input with Zod `safeParse()` or existing `parseOrThrow` helpers.
- Export both Zod schemas and inferred types for shared contracts.
- Keep validation messages and shape definitions centralized in shared domain modules.
- Do not validate the same value repeatedly across one operation unless the boundary requires independent trust enforcement.

## Access Control Contract

- Phase 10 replaces the shipped `UserRoleSchema` enum and static capability map with validated, provider-neutral roles, resources, actions, grants, and user-role assignments; remove parallel static (`ROLE_CAPABILITIES` / `hasCapability`) authorization sources after migration.
- `RoleAccessService` and `*posAccessFor` remain UI conveniences, but must consume the shared workspace-aware authorization evaluator. Route guards, stores, and repository/provider boundaries must independently revalidate the actor, active `workspaceId`, and effective grants; never treat route guards or hidden controls as authorization.

### Workspace Scoping and Account Ownership

- Every tenant-owned record must carry a `workspaceId` and remain isolated to that workspace. This applies to products, categories, workspace users, roles, grants, user-role assignments, images, image tags, transactions, transaction histories, orders, and POS icons.
- Non-`ADMIN` accounts (`OWNER`, `CASHIER`, and custom workspace roles) are owned by a single `workspaceId`. `ADMIN` accounts are **global** (cross-workspace) identities.
- When a global `ADMIN` signs in, the console auto-selects the seeded default workspace (`ws-default`); the ADMIN may select another workspace from the Workspaces page. Single-workspace users resolve directly to their owning `workspaceId`.
- Repository/provider boundaries must scope every list, lookup, stats, orderable-item query, relationship check, and mutation by the actor's active `workspaceId`; persisting a `workspaceId` on a record alone does not provide isolation. Global `ADMIN` access to tenant data is limited to the selected active workspace.
- Cross-record references must remain within one workspace (for example, product-to-category, image-to-tag, order-to-product, transaction-to-order/payment, and user-to-role assignment). Migrate legacy default-workspace records to `ws-default` before requiring `workspaceId`.
- `AccessAuditEvent` and workspace `Translation` catalog overrides also isolate strictly by `workspaceId`.

### Role Model and Non-Overridable Invariants

- Built-in `ADMIN`, `OWNER`, and `CASHIER` roles are **locked** (non-editable and non-deletable) and seeded with the baseline access matrix.
- Custom workspace roles are supported and may be created, edited, and archived by authorized workspace administrators within their privilege boundary. Each workspace user holds **one role**.
- The following invariants cannot be overridden by role/grant configuration:
  - Cashier order access is object-scoped by `cashierId` (read and write restricted to orders assigned to that cashier) and restricted to the `Today` date filter.
  - Image reading (`images:read`) remains separate from image gallery management (`images:manage`).
  - `Users` and `Settings -> Access` administration remain restricted to authorized `ADMIN`/`OWNER` identities.
  - `Settings -> Translation` catalog overrides remain restricted to `ADMIN` (`translations:manage`).

### Resource/Action Catalog, Precedence, and Landing Routing

- Authorization defaults to **deny** using **allow-only** grants over the closed, schema-validated `(resource, action)` catalog (do not accept arbitrary client-defined resources or actions):
  - `orders:read`, `orders:write`, `orders:filter-any-date`
  - `catalog:manage`
  - `images:read`, `images:manage`
  - `settings:access`
  - `users:manage`, `access:manage`, `translations:manage`
  - `widgets:active-orders:read`, `widgets:shift-summary:read`
- Post-login workspace landing routes are resolved by capability order (`orders:read` → `/terminal/orders`, else `catalog:manage` → `/terminal/products`, else `settings:access` → `/terminal/settings`), replacing hardcoded role-name branching.

### Administrative Authority, Safeguards, and Audit Model

- **Privilege-subset rule:** `OWNER` manages users and custom roles within their own workspace only, cannot create/edit/suspend global `ADMIN` accounts, and cannot grant permissions they do not hold (including `translations:manage` or missing mutations).
- **Self-escalation & last-admin safeguards:** Actors cannot elevate their own role/grants or bypass privilege-subset rules, and every workspace must retain **at least 1 active `OWNER`**.
- **UI ownership:** The `/terminal/users` route owns user lifecycle, activation/PIN resets, and single-role assignment; `Settings -> Access` (gated on `access:manage`) owns locked built-in role inspection, custom role CRUD, grant configuration, and `AccessAuditEvent` history.
- **Audit logging:** Record append-only `AccessAuditEvent` entries (`actorId`, `workspaceId`, `action`, `targetType`/`targetId`, summary/diff, `timestamp`) for all user lifecycle, PIN reset, and role/grant changes.

### User Lifecycle, Activation Proof, PIN, and Session Rules

- Account states are `PENDING_ACTIVATION` (no PIN credential yet), `ACTIVE` (enrolled PIN), and `SUSPENDED` (blocks sign-in and unlock while preserving the stored PIN credential).
- Provisioning a pending user or reissuing activation generates a single-use activation code valid for **24 hours**, revealed once in a copy dialog to the issuing `ADMIN`/`OWNER` and persisted only as a salted hash with `expiresAt` and `usedAt`; reissuing invalidates prior unused codes.
- Credentials use an **exact 6-digit numeric PIN**, hashed asynchronously via WebCrypto (`PBKDF2`/`SHA-256` with per-user salt); never persist or log raw PINs.
- Public `/lock` removes unauthenticated self-sign-up (`signUp`) and the open mock-user dropdown, requiring **`handle` or `email` + 6-digit PIN** with generic anti-enumeration error messages.
- **Brute-force protection:** **5 consecutive failed PIN attempts** trigger a **5-minute temporary cooldown** (never permanent auto-suspension).
- **Session lifecycle:** Suspending a user, resetting their PIN, or revoking workspace membership immediately invalidates active or in-session-locked sessions; live grant changes trigger route/capability re-evaluation. In-session lock preserves the signed-in user's workspace and requires their PIN to resume, while exposing an explicit **"Sign out `<user>`"** escape hatch for abandoned terminals.
- **Mock seeds:** Existing seed users (`u-admin`, `u-owner-1`, `u-cashier-1`, `u-cashier-2`) migrate as `ACTIVE` with known dev PINs, accompanied by seeded `PENDING_ACTIVATION` and `SUSPENDED` example fixtures for end-to-end verification.

### Settings, Pre-Login Defaults, and Widgets

- Personal Settings (`General`, `UI/UX`, `Widgets`, including `language`, `currency`, `inactivityTimeoutMinutes`, appearance, density, accents, route transitions, smooth scroll, and lockscreen toggles) are available to every role and isolated per `userId`.
- When signed out (`currentUser() === null`), `/lock` uses fixed safe guest/device defaults and hides all user/workspace widgets.
- Widgets (`activeOrders` and `shiftSummary`, using local calendar `Today` metrics scoped by `cashierId` or workspace-wide for `orders:filter-any-date` roles) are resource-gated, stay visible during an **in-session lock** when enabled and authorized, and immediately hide and block underlying data access if their grant is revoked.
- Translation catalog overrides are identified by `(workspaceId, scope, locale)`. Only global `ADMIN` with `translations:manage` may manage drafts, publish, reset, or read change history. Runtime reads expose published overrides for the authenticated active workspace. Bundled catalogs remain the base; see [TRANSLATION-CATALOG](./TRANSLATION-CATALOG.md) for supported scopes/locales, validation, merge behavior, and history requirements.

## Design System

### Required before building or changing a screen

- Inspect the closest existing console page and the relevant `libs/shared/ui` and `libs/console/ui` components. Follow their established composition and interaction patterns; extend or reuse them before creating another component.
- Reuse shared primitives and directives for recurring treatments, including `PageHeader`, `EmptyState`, `LoadingState`, `StatusBadge`, `PosToneDirective`, `PosCyberSurfaceDirective`, `PosInteractiveCardDirective`, and `PosCascadeItemDirective` where they fit.
- Build a deliberate visual hierarchy with Tailwind v4 utilities, existing spacing/surface/typography tokens, and established interaction patterns. A generic heading plus stock form fields/table/buttons is not a finished console screen.
- Use existing `--pos-*` and `--mat-sys-*` tokens and semantic accent roles (`kaya`, `sange`, `yasha`, `radiance`, `dagon`) via Tailwind/tokens before adding values. Do not scatter raw brand/status colors or duplicate token values, and do not introduce custom class names on pages or features.
- Preserve the Steam Big Picture and cyberpunk terminal direction: generous touch-friendly loose density, a compact workstation density, restrained token-based glow, and responsive layouts. Do not replace the established visual language with default browser styling or a generic admin template.
- Before calling UI work complete, compare the screen with existing console pages at mobile/desktop widths and loose/compact density; revise it if it looks generic or disconnected from the console.
- Keep custom CSS scoped strictly to reusable shared UI components or genuine selectors, pseudo-elements, animations, or integrations that utilities cannot express.

### Routed New Order Flow

- The cashier New Order workflow is a routed feature page at `/terminal/orders/new`, not the default Orders-page modal entry.
- The Orders feature requires `orders.read`; `/terminal/orders/new` requires `orders.write`.
- Owners have read-only access and may use all Orders filters; cashiers are restricted to the Today date filter.
- Only users with `orders.write` may create, pay, or cancel orders. Cashier writes must also be restricted to orders assigned to that cashier. The New Order route must remain guarded even though owners can access the parent Orders route.
- The Orders-page **New order** action must navigate to the routed page through Angular Router.
- Keep existing dialogs for narrowly scoped confirmation, payment, and receipt workflows. They must not become the New Order page shell.
- The routed page must own cart, customer, discount, validation, pending-order save, and draft-discard state. It must not initiate payment or order cancellation.
- Creating an order always saves it as `PENDING`, assigns it to the authenticated cashier, and returns the cashier to the pending/active Orders list, where the new order is discoverable.
- Payment and order cancellation may only be initiated from the pending/active Orders list. Do not expose either action in the New Order flow or on paid/canceled order views.
- If payment is canceled or fails, the order remains pending and the cashier returns to or stays on the pending/active list to retry.
- The route remains inside the existing Orders feature and must not introduce a separate role or repository boundary.
- Navigation, browser refresh, route leave, and discard behavior must preserve or deliberately clear the draft according to the approved Phase 9B checklist.
- Present eligible products as touch-friendly cards with an obvious add-to-cart action and Angular Material ripple feedback. Cards/actions must remain keyboard accessible.
- Provide category filters as selectable capsules, following the active Products page's Material chip pattern, with a suitable small-screen layout. Selecting any specific category deselects **All categories**; selecting **All categories** clears specific filters.
- Use a Material expansion panel for the cart. It starts expanded on desktop and collapsed on mobile; its header shows the current total cart-item quantity aligned to the trailing/right side.
- On mobile, place the cart panel before product search and results so the cart is immediately available at the top of the page.
- Keep order totals visible outside the expandable cart contents, and keep the Cancel and Save as Pending actions available near the top of the page.
- Pair each quantity input with accessible Material decrement/increment buttons positioned side by side next to the field. Respect minimum quantity and current product stock when enabling or applying those controls.
- Apply the Design System rules above; keep touch targets generous and density-aware, with restrained token-based glow.
