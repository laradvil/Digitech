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
