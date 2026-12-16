## Checklist: Phase 10 — User Onboarding, Settings, and Dynamic Access

Replace the fixed role-to-capability map with provider-neutral, data-backed role/resource/action authorization. Deliver user creation and activation before expanding into the broader Access and Settings workflows. Keep implementation mock-first; production repositories and Firebase enforcement are in the later phases documented in the [production checklist](../prod/checklist-prod.md).

Priority order: **P0** settles account, credential, and authorization policy; **P1** builds schemas, contracts, trusted mock foundations, and the first user-onboarding workflow; **P2** expands administration, personal Settings, and Translation. Complete dependencies before starting each dependent subphase.

### Phase 10A — User onboarding, authorization, and security policy (P0)

- [x] Define Settings boundaries: General, UI/UX, and Widgets are personal; Access is workspace-wide and ADMIN/OWNER-only; Translation edits app catalogs and is ADMIN-only
- [x] Scope roles and user-role assignments to a workspace (workspace-scoped)
- [x] Support custom workspace roles while locking built-in `ADMIN`, `OWNER`, and `CASHIER` roles (non-editable); custom roles can be adjusted/archived later
- [x] Use a single-role-per-user assignment model (custom roles cover hybrid permission sets)
- [x] Define user-account ownership scope: non-`ADMIN` accounts (`OWNER`, `CASHIER`, custom roles) are owned by a single workspace, while `ADMIN` accounts are global (cross-workspace)
- [x] Resolve active `workspaceId` to the default seeded workspace (`ws-default`) for global `ADMIN`, support ADMIN workspace selection, and resolve single-workspace ownership for workspace users; define tenant isolation for workspace-owned records
- [x] Define the closed `(resource, action)` catalog (`orders:read`, `orders:write`, `orders:filter-any-date`, `catalog:manage`, `images:read`, `images:manage`, `settings:access`, `users:manage`, `access:manage`, `translations:manage`, `widgets:active-orders:read`, `widgets:shift-summary:read`), allow-only grants with deny-by-default precedence, capability-driven landing route order (`orders:read` → `/terminal/orders`, else `catalog:manage` → `/terminal/products`, else `settings:access` → `/terminal/settings`), and non-overridable invariants (`cashierId` ownership, Today-only cashier filter, `ADMIN`-only translations, `ADMIN`/`OWNER`-only user/access management)
- [x] Define ADMIN/OWNER user-management authority per workspace (`OWNER` cannot create or mutate global `ADMIN` accounts or grant permissions they lack), supported lifecycle actions, protected fields, `AccessAuditEvent` audit schema fields, per-workspace last-admin safeguard (at least 1 active `OWNER` per workspace), indirect self-escalation protections, and UI ownership (`Users` route vs. `Settings -> Access`)
- [x] Define explicit account states: a user without a PIN credential is `PENDING_ACTIVATION`; a successfully activated account is `ACTIVE`; suspension (`SUSPENDED`) is a separate state and must not erase the user's PIN credential
- [x] Remove public `/lock` self-sign-up (`signUp` / `createCashier`) in favor of admin-provisioned activation, and switch public `/lock` sign-in from the user-list dropdown to identifier (`handle` or `email`) + PIN input to prevent account enumeration
- [x] Require a single-use, 24-hour expiring activation code before a pending user can set a PIN; deliver once in a copy dialog to the issuing ADMIN/OWNER, store only salted hash + `expiresAt` + `usedAt`, and invalidate prior unused codes on reissue
- [x] Confirm PIN sign-in for public authentication and same-user PIN reauthentication for in-session lock; keep sign-out separate
- [x] Keep existing seeded mock users (`u-admin`, `u-owner-1`, `u-cashier-1`, `u-cashier-2`) as `ACTIVE` with known dev PIN credentials, and seed example `PENDING_ACTIVATION` and `SUSPENDED`/inactive user fixtures to verify onboarding, activation, and suspension flows
- [x] Require an exact 6-digit numeric PIN signed in via `handle` or `email`, hashed with async WebCrypto (`PBKDF2`/`SHA-256` + per-user salt), and invalidate active/locked sessions immediately on suspension, PIN reset, or membership revocation; never store raw PINs
- [x] Define brute-force protections (5 failed PIN attempts trigger a 5-minute temporary cooldown without permanent auto-suspension) and generic anti-enumeration authentication failures
- [x] Keep `inactivityTimeoutMinutes` as a personal per-user preference, and keep user-enabled lock-screen widgets (`activeOrders`, `shiftSummary`) visible during in-session locks (while hidden on the public unauthenticated `/lock` screen)
- [x] Use fixed safe guest/device defaults on `/lock` when `currentUser()` is `null`
- [x] Define widget eligibility as workspace-evaluated resource/action access (reconciling the deferred Phase 8 daily session-performance widget using local calendar `Today` paid-orders/sales/average-ticket stats scoped by `cashierId` or `orders:filter-any-date`); each user may select only eligible widgets for the active workspace, and widget preferences/data remain private to that user
- [x] Define behavior when a user loses widget access, including immediately hiding the widget and blocking access to its underlying data

**Exit:** workspace scoping, account ownership, single-role & locked built-in/custom-role rules, 24h activation code, exact 6-digit PIN, 5-attempt/5-minute cooldown, role/grant catalog, session-invalidation, guest defaults, widget eligibility, administrative-safety, and non-overridable rules were documented in the former [implementation contract](../../../../../CONTRACT.md).

### Phase 10B — User, credential, and authorization schemas (P0)

- [x] Align `MockDatabase.createUser` and user input/seed contracts with the updated `UserSchema` fields (`displayName`, `email`), lifecycle status, and single-workspace vs. global `ADMIN` ownership
- [x] Add validated schemas and types for workspace identity (`Workspace`, `WorkspaceId`), account profile/status, 24h activation proof metadata, and protected 6-digit PIN credential metadata; never model a raw PIN as persisted user data
- [x] Add validated shared-domain schemas and types for workspace-scoped roles (locked built-in flags vs. custom roles), closed `(resource, action)` pairs, allow-only grants, single-role user-role assignments (`workspaceId` + `userId` + `roleId`), `AccessAuditEvent` records (`workspaceId`-tagged), and user-owned Settings/lockscreen/inactivity/widget preferences
- [x] Define migration and seed behavior from the current `UserRole` enum, static `ConsoleCapability` map (explicit mapping to `(resource, action)` pairs plus `users:manage`, `access:manage`, `translations:manage`, and widget resources), existing seeded `ACTIVE` users (with hashed dev PINs), new seeded `PENDING_ACTIVATION` (with valid 24h dev activation code) and `SUSPENDED` example users, existing seeded orders/products/categories/images (bound to `ws-default`), and existing global `localStorage` settings

**Depends on:** Phase 10A.

**Exit:** validated workspace/user/auth/access/audit shapes and a deterministic migration plan are approved before contracts or mock persistence are added.

### Phase 10C — Provider-neutral identity and access contracts (P1)

- [x] Add a provider-neutral user-management contract for creating, reading, updating, suspending/reactivating, and assigning a workspace-scoped role to users (respecting single-workspace ownership vs. global `ADMIN`)
- [x] Extend `AuthRepo` with active `workspaceId` session resolution (`ws-default` for `ADMIN`), 24h activation-code consumption, exact 6-digit PIN enrollment/verification/reset, same-user lock-screen reauthentication, 5-attempt/5-minute cooldown tracking, and active-session invalidation/re-evaluation contracts
- [x] Add provider-neutral repository contracts for workspace-scoped custom roles and allow-only resource/action grants, `AccessAuditEvent` recording/querying, and per-user Settings/widget preferences

**Depends on:** Phase 10B.

**Exit:** contracts distinguish pending activation, active and suspended users; single-workspace users vs. global `ADMIN`; active workspace context; public authentication and in-session reauthentication; audit logging; and user-owned preferences and workspace authorization.

### Phase 10D — Trusted mock user and authorization foundation (P1)

- [x] Implement mock persistence for workspaces (`ws-default`), users (including seeded `ACTIVE`, `PENDING_ACTIVATION`, and `SUSPENDED` examples), account status, hashed 24h activation codes, salted/hashed PIN credentials, locked built-in roles (`ADMIN`, `OWNER`, `CASHIER`), custom workspace roles, allow-only resource/action grants, append-only `AccessAuditEvent` logs, and user-owned preferences
- [x] Implement async WebCrypto (`PBKDF2`/`SHA-256` with per-user salt) mock 6-digit PIN enrollment and verification, one-time 24h activation-code use/expiry, recovery, 5-attempt retry limits, and 5-minute cooldown according to policy
- [x] Replace static-only authorization checks with a shared workspace-aware dynamic evaluator consumed by `RoleAccessService`, `*posAccessFor`, route guards, navigation, stores, and repository boundaries, then remove the parallel static `ROLE_CAPABILITIES` / `hasCapability` authorization source
- [x] Enforce per-workspace ADMIN/OWNER user-management authorization, immutability of locked built-in roles (`ADMIN`, `OWNER`, `CASHIER`), privilege-subset rules (preventing `OWNER` from creating/mutating global `ADMIN` accounts or grants above their authority), default-deny checks, actor and `workspaceId` revalidation, cross-workspace isolation, and live session invalidation/route re-evaluation on suspension, PIN reset, or grant/membership revocation; prevent self-escalation and require at least 1 active `OWNER` per workspace
- [x] Preserve cashier order assignment and image read/manage boundaries within the active workspace in the evaluator and mock repositories

**Depends on:** Phase 10C.

**Exit:** mock repositories enforce workspace isolation, built-in role immutability, account lifecycle, activation, hashed PIN verification, audit logging, and dynamic role/grant policy independently of UI state with no parallel static authorization source remaining.

### Phase 10E — Users menu and account-creation workflow (P1; first delivered admin workflow)

- [x] Add a Users navigation item and `/terminal/users` route visible and accessible only via `users:manage` (ADMIN/OWNER in the active workspace); enforce the same restriction in route guards and user-management repositories
- [x] Let ADMIN/OWNER create workspace users as `PENDING_ACTIVATION` (with global `ADMIN` creation/mutation restricted to authorized `ADMIN` actors), assign one approved workspace role within their privilege boundary, and issue a single-use, 24-hour activation code via a one-time reveal/copy modal
- [x] Provide workspace-scoped user list/search, account-status visibility, and access/user audit history; support approved profile edits, suspend/reactivate, activation-code reissue/revocation, and PIN reset initiation flows
- [x] Allow ADMIN/OWNER to initiate PIN reset without viewing or choosing the user's PIN; follow the approved re-enrollment and active/locked session-revocation policy
- [x] Prevent account creation, workspace assignments, or edits from bypassing single-workspace ownership, privilege-subset, self-escalation, and `>= 1` active `OWNER` per-workspace safeguards

**Depends on:** Phases 10A–10D.

**Exit:** authorized workspace administrators can provision pending users and deliver one-time 24h activation codes, and no new account can authenticate before completing activation.

### Phase 10F — PIN activation, sign-in, and lock-screen experience (P1)

- [x] Remove the unauthenticated public `signUp` (`createCashier`) form and the open mock-user dropdown from `/lock`, replacing public sign-in with `handle`/`email` + exact 6-digit numeric PIN authentication under the anti-enumeration policy
- [x] Let a `PENDING_ACTIVATION` user prove account ownership with the 24h activation code and enroll a 6-digit PIN; transition to `ACTIVE` only after successful enrollment
- [x] Add public PIN sign-in with active-workspace resolution (`ws-default` for `ADMIN`, owning workspace for workspace users, rejecting `PENDING_ACTIVATION` or `SUSPENDED` users), localized validation, generic failure states, 5-attempt/5-minute cooldown feedback, and capability-driven default workspace routing (`orders:read` → `/terminal/orders`, else `catalog:manage` → `/terminal/products`, else `settings:access` → `/terminal/settings`)
- [x] Require the active user's 6-digit PIN to unlock an in-session lock; preserve that user's active workspace, role, and session state without switching accounts, while providing an explicit **"Sign out `<user>`"** escape hatch on abandoned terminals (safely handling unsaved `/terminal/orders/new` drafts)
- [x] Integrate PIN reauthentication with manual and personal inactivity locks, stop `Shell`'s inactivity timer from locking while signed out, keep user-enabled `activeOrders` and `shiftSummary` widgets visible during in-session locks (while hidden when signed out), and apply fixed safe guest defaults on `/lock` when signed out

**Depends on:** Phase 10D; activation and reset controls must use the authorized Users workflow from Phase 10E.

**Exit:** pending and suspended users cannot sign in; active users can sign in to their authorized workspace or resume only their own locked session under the approved PIN policy without exposing account existence or abandoned-session data.

### Phase 10G — Workspace Access administration UI (P2)

- [x] Gate `Settings -> Access` on `access:manage` (replacing the temporary `catalog.manage` check) for authorized ADMIN/OWNER users in the active workspace
- [x] Build the Access category to view locked built-in roles (`ADMIN`, `OWNER`, `CASHIER`) as read-only, create/edit/archive custom workspace roles, configure allow-only grants over the closed `(resource, action)` catalog within the actor's privilege boundary, and view workspace `AccessAuditEvent` history
- [x] Keep account creation, lifecycle operations, and workspace user-role assignment in the Users menu; role/grant management must use the shared workspace-aware authorization evaluator

**Depends on:** Phase 10D. The UI must not substitute for repository-level authorization or administrative safeguards.

### Phase 10H — Personal Settings and widget controls (P2)

- [x] Split Settings into General, UI/UX, Widgets, Access, and Translation categories with responsive, keyboard-accessible navigation
- [x] Keep language and currency selection personal, available to every role, and under General
- [x] Persist General, UI/UX, and lockscreen preferences per user (appearance, density, accent, language, currency, route-transition, smooth-scroll, personal `inactivityTimeoutMinutes`, and `LockScreenService` toggles), hydrating on sign-in and reverting to fixed safe guest/device defaults on sign-out without cross-user leakage
- [x] Let users configure only their own eligible lock-screen widgets for the active workspace (including the deferred daily session-performance widget with local `Today` stats); enforce workspace-scoped widget grants and workspace-scoped widget data at both the UI and data-access boundary while keeping authorized widgets visible during in-session lock and immediately hiding/blocking data on grant revocation

**Depends on:** Phase 10C for personal preference contracts; widget configuration also depends on Phase 10D's evaluator and grant enforcement.

### Phase 10I — Translation catalog policy and contracts (P2)

- [x] Define workspace-scoped editable catalog scope, supported locales, runtime override/merge behavior over bundled `/i18n/*.json` files, interpolation placeholder (`{{...}}`) validation, edit/publish and reset-to-default behavior, and required change history; keep management ADMIN-only
- [x] Add validated schemas and types for workspace-scoped translation catalog overrides, metadata, and change history
- [x] Add a provider-neutral repository contract for reading/updating/resetting active-workspace catalogs and enforcing `translations:manage` (ADMIN-only) access

**Depends on:** Phase 10A's authorization policy. Catalog work follows the initial user-onboarding workflow.

### Phase 10J — Mock Translation persistence and editor (P2)

- [x] Split bundled copy into `common`, `orders`, `products`, `categories`, `gallery`, `users`, `settings`, `access-admin`, and `shell` feature-area catalogs; migrate existing translation keys and localize the Users page's currently hard-coded copy
- [x] Implement mock workspace-scoped translation catalog override persistence with placeholder/schema validation, `TranslocoLoader` deep-merge over bundled JSON defaults, reset-to-default support, and ADMIN actor revalidation
- [x] Gate `Settings -> Translation` on `translations:manage` (replacing hardcoded `role === 'ADMIN'`) and build the ADMIN-only editor for the active workspace's catalogs while enforcing authorization at the trusted data boundary

**Depends on:** Phase 10I. Mock-mode catalog management is implemented; production persistence remains deferred.

### Pre-Phase 10K — Workspace Menu and management (P2)

- [x] Add a **Workspaces** menu and management page available to global `ADMIN` accounts, with a workspace directory and create/update operations
- [x] Create a new workspace together with its initial `PENDING_ACTIVATION` `OWNER` invitation; persist both as one setup operation and keep the workspace in setup-pending state until the OWNER activates
- [x] Reveal a single-use, 24-hour activation code for the initial OWNER and let an ADMIN reissue it if it expires; mark the workspace ready after OWNER activation while preserving the active-OWNER invariant for ready workspaces
- [x] Let global `ADMIN` select the active workspace; re-evaluate permissions and refresh workspace-scoped data when the selection changes, without leaking state across workspaces
- [x] Provide a second workspace and representative workspace-owned users, roles, grants, orders, and translation overrides so isolation can be exercised in local verification

**Purpose:** Establish multi-workspace admin operation and test fixtures before Phase 10K's cross-workspace regression checks. Workspace owners remain limited to their own workspace.

### Phase 10K — Regression and exit validation (P2)

- [x] Verify cross-workspace denial for Users, Roles/Grants/Assignments, Products, Categories, Images/ImageTags, Transactions/TransactionHistories, Orders, POS Icons, catalogs, and translations; verify global `ADMIN` access only through the selected workspace and workspace-owned users restricted to their assigned workspace.
- [x] Verify built-in role immutability (`ADMIN`, `OWNER`, `CASHIER`) vs. custom role CRUD, single-role assignment, ADMIN/OWNER user-management authorization, privilege-subset boundaries, activation-code expiry/reuse/one-time reveal, pending/active/suspended transitions, session invalidation, last-OWNER and self-escalation safeguards, and audit logging.
- [x] Verify exact 6-digit PIN enrollment/recovery, 5-attempt/5-minute cooldown, generic `handle`/`email` authentication failures, capability-driven routing, same-user session unlock, abandoned-lock sign-out and draft handling, widget visibility/revocation, safe guest defaults, and per-user preference isolation including inactivity timeout.
- [x] Verify cashier order ownership and Today filtering, image access/management boundaries, category navigation, translation authorization/validation/reset, workspace-scoped catalogs, and smooth-scroll behavior.

**Depends on:** run focused tests with each subphase; complete this regression pass after Phases 10D–10J, Pre-Phase 10K, and Phase 11 workspace-isolation remediation.

**Phase 10 exit criteria:** the mock console enforces workspace isolation, user lifecycle, activation, hashed PIN authentication, audit logging, and dynamic grants at trusted repository boundaries without parallel static policies; ADMIN/OWNER can create and manage workspace users through the Users menu; pending users activate only with valid proof and PIN enrollment; users can sign in and unlock only their own session; ADMIN/OWNER can manage workspace roles/grants; ADMIN can manage active-workspace translation overrides; every user can configure only their own permitted widgets and personal preferences; and current order-ownership and image-access rules remain enforced.
