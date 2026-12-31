# Posisu Roadmap Task Plan (Reference)

> Reference plan for tracking progress. This file is **not** the active task board.
> Active execution is tracked in `.team/orchestrator/task-board.md` (one active task at a time).

## How to use

- Source of truth for scope/order: `docs/roadmap.md` (this file breaks it into executable subtasks).
- Before starting any task, Orchestrator creates/updates the active task in `.team/orchestrator/task-board.md` and creates the task branch.
- Branch pattern (from `.team/PROJECT.md`): `P<phase-number>T<task-number>-short-name` (lowercase).
- Unit tests are **disabled** by default (`.team/config.json` => `reviewer.unitTests: disabled`), so every task board entry must mark **Unit tests: not required** unless the developer changes the setting.
- Status markers in this file: `[ ]` not started, `[~]` in progress (active), `[x]` done (merged + developer confirmed), `[!]` blocked/needs decision.
- Do **not** mark a roadmap item done here until the developer confirms the merge.

## Global constraints (apply to every task)

- Read `docs/contract.md` before editing. Follow it as written.
- **Scope focus (developer instruction):** work only on `apps/console/` and its dependencies. Do **not** touch or consume anything under `apps/landing/`, `libs/shared/ui/popover/`, `libs/landing/` (and keep excluding `apps/image-cropper-demo/`).
- If any console code/dependency depends on `apps/landing/`, `libs/shared/ui/popover/`, or `libs/landing/`, remove that dependency/usage as part of the task (do not ask for confirmation; do not get stuck on this).
- Reuse/extend existing console/shared abstractions before creating new ones.
- Repository boundaries stay provider-neutral; screens use repository interfaces only.
- Tailwind v4 utilities for page/feature styling; postfix important modifier only (`class!`), never `!class`; no class-name string interpolation.
- Angular LTS standalone + existing conventions; prefer signals/computed; Material for controls/overlays/loading.
- Strict TypeScript; validate external/provider input with Zod `safeParse()` / `parseOrThrow`; infer/export types from schemas where applicable.
- Security/tenancy rule for Firebase phases: store data under `workspaces/{workspaceId}/`; Security Rules are the boundary (not route guards).
- Never push/merge; never edit/commit on `dev/v2` (main).

## Progress snapshot

- Current phase: **P1 complete (mock, owner walkthrough passed) / P2 checkpoint**
- Active task: none (waiting for developer go-ahead for P2T1)
- Next planned task: **P2T1**

---

## P0 · Clean start

**Phase goal:** Tests, lint and build pass.
**Phase exit:** Lint, tests and build pass (locally and in CI per P0T7).

### P0T1 - Make console tests pass (remove excluded-lib deps/aliases)
- Status: [x] Done (merged to dev/v2 as `9497645`; merge performed by Orchestrator per developer instruction)
- Suggested branch: `p0t1-console-test-baseline`
- Roadmap item: `P0T1 Make tests pass: old aliases in vitest.config.mts, popover spec` (re-scoped by developer instruction)
- Goal: Make console-focused tests pass; remove/ignore excluded-lib (`libs/shared/ui/popover`, `libs/landing`, `apps/landing`) dependencies from console/test config.
- Depends on: none
- Subtasks:
  - [x] Reproduce failing tests and capture exact failures/commands.
  - [x] Inspect `vitest.config.mts` for stale aliases (including `@pos/popover`, `@pos/popover/playground`) and remove aliases/usages tied to excluded libs.
  - [x] If any console code/dependency imports or depends on excluded libs, remove that dependency/usage (do not touch excluded libs; do not ask for confirmation).
  - [x] Exclude/avoid running tests from excluded areas; focus on console + its dependencies.
  - [x] Fix remaining console-related test failures (minimal, focused).
  - [x] Re-run affected console tests until passing; record commands/results.
- Acceptance:
  - [x] Console-focused tests pass for the scoped run.
  - [x] No `@pos/popover` / landing/popover-lib dependency remains in console/test config or console code.
  - [x] No files under `apps/landing/`, `libs/landing/`, `libs/shared/ui/popover/` edited.
- Notes/Risks:
  - Developer instruction overrides roadmap's popover-spec detail: do not touch/fix excluded libs; remove their usage from console scope instead.

### P0T2 - Fix lint error in landing/ui/visual-stage (SKIPPED for console scope)
- Status: [x] Skipped / N/A for console scope
- Suggested branch: `p0t2-fix-visual-stage-lint` (not used)
- Roadmap item: `P0T2 Fix the lint error in landing/ui/visual-stage`
- Goal: N/A for current console-only scope.
- Depends on: none
- Subtasks:
  - [x] Skipped by developer instruction: do not touch `libs/landing/` or `apps/landing/`.
- Acceptance:
  - [x] No landing files touched; task excluded from console P0 execution.
- Notes/Risks:
  - If console CI/lint later fails because landing is included in workspace-wide commands, handle by scoping commands to console + dependencies (not by editing landing).

### P0T3 - Fix timestamp defaults in product schema
- Status: [x] Done (merged to dev/v2 as `afa3b79`; merge performed by Orchestrator per developer instruction)
- Suggested branch: `p0t3-fix-product-timestamp-defaults`
- Roadmap item: `P0T3 Fix the timestamp defaults in product.ts`
- Goal: Ensure product timestamps default at instance creation/validation time, not module-load time.
- Depends on: P0T1 recommended.
- Subtasks:
  - [x] Locate the product schema (`libs/console/domain/src/lib/schemas/product.ts`) and confirm current defaults (`createdAt`/`updatedAt` use `TimeUtil.toUTCNoMs(new Date())` at schema construction).
  - [x] Check for same timestamp-default anti-pattern in nearby console domain schemas touched by product flows (only fix what is in-scope / necessary; avoid broad refactor).
  - [x] Replace module-load defaults with runtime defaults (Zod-safe pattern) while preserving ISO/no-ms format and type safety.
  - [x] Verify create/add/patch product flows still validate (types + schema behavior).
  - [x] Run affected typecheck/lint (per project rules) and record results.
- Acceptance:
  - [x] `createdAt`/`updatedAt` defaults are evaluated when schema defaulting runs, not once at import time.
  - [x] Product schema/types remain valid and exported as before.
  - [x] No console behavior regression in product flows.
- Notes/Risks:
  - Roadmap names `product.ts`; actual schema file is `libs/console/domain/src/lib/schemas/product.ts`. Keep scope explicit in task board.

### P0T4 - Hide zero tax line and save tax rate on each order
- Status: [x] Done (merged to dev/v2 as `969d35d`; merge performed by Orchestrator per developer instruction)
- Suggested branch: `p0t4-hide-zero-tax-save-rate`
- Roadmap item: `P0T4 Hide the zero tax line and save the tax rate on each order`
- Goal: Keep tax invisible when default (0) but persist the tax rate on orders for future use.
- Depends on: P0T3 recommended (domain schema changes discipline), not strictly required.
- Subtasks:
  - [x] Trace current tax flow: order schema/totals, cart/order creation, checkout/payment, receipt/order detail UI.
  - [x] Confirm roadmap decision: "Tax defaults to 0 and stays hidden. It can be set per order later."
  - [x] Update domain schemas/types so each order stores tax rate (and totals remain consistent). Validate with Zod at boundaries.
  - [x] Ensure mock data-access/repos create/save orders with the tax rate field.
  - [x] Hide tax line in UI only when tax is zero/default (do not remove tax support). Keep non-zero tax visible.
  - [x] Verify receipt/order summary math still matches stored totals.
  - [x] Run affected typecheck/lint/build checks as appropriate; record results.
- Acceptance:
  - [x] Orders persist a tax rate value (default 0).
  - [x] Zero-tax UI lines are hidden in relevant order/checkout/receipt views.
  - [x] Non-zero tax can still be represented/displayed correctly.
  - [x] No regression in order totals/payment flow.
- Notes/Risks:
  - Touches domain + data-access-mock + console UI; keep provider-neutral boundaries.

### P0T5 - Shrink first load (budget failure at 1.5 MB)
- Status: [x] Done (merged to dev/v2 as `a5e14b9`; merge performed by Orchestrator per developer instruction)
- Suggested branch: `p0t5-reduce-initial-bundle`
- Roadmap item: `P0T5 Shrink the first load: 1.39 MB now, and the build fails at 1.5 MB`
- Goal: Reduce initial bundle so build passes budget with safe margin.
- Depends on: P0T1-P0T4 recommended (stabilize first).
- Subtasks:
  - [x] Reproduce build/budget failure and capture current bundle stats.
  - [x] Identify largest contributors in initial bundle (source-map/bundle analyzer or Nx/Angular build stats).
  - [x] Apply low-risk optimizations first (lazy loading, route-level code splitting, removing accidental eager imports, icon/material import cleanup) following existing architecture.
  - [x] Re-measure after each change; avoid UX regressions (especially shell/orders flows).
  - [x] Confirm build passes budget and document resulting size in task summary.
- Acceptance:
  - [x] Production build passes configured budget.
  - [x] Initial load is measurably reduced (record before/after).
  - [x] No broken routes/lazy-load regressions in console.
- Notes/Risks:
  - May require trade-offs; if optimization needs risky architectural change, escalate to developer with options.

### P0T6 - Remove `functions/lib` (after `main` check)
- Status: [x] Done (merged to dev/v2 as `addb919`; merge performed by Orchestrator per developer instruction)
- Suggested branch: `p0t6-clean-functions-lib`
- Roadmap item: `P0T6 Check \`main\` for \`functions/src\`, then remove \`functions/lib\``
- Goal: Remove stale generated functions output safely.
- Depends on: none (can run independently), but safer after P0T1.
- Subtasks:
  - [x] Confirm current repo state: root `functions/` exists with `lib/` and no `src/` (verify at execution time).
  - [x] Check `main` (and current dev branch context) for `functions/src` as roadmap requires; record findings.
  - [x] If `functions/src` exists on `main` or is needed, STOP and ask developer (do not delete blindly).
  - [x] If safe, remove `functions/lib` and any references/config that only point to generated lib output (minimal, verified).
  - [x] Ensure lint/test/build are not broken by the cleanup.
- Acceptance:
  - [x] `main` checked for `functions/src` and result recorded.
  - [x] `functions/lib` removed only when confirmed safe.
  - [x] No broken scripts/config references.
- Notes/Risks:
  - Repo currently has root `functions/` (not `apps/functions/`). Roadmap text mentions `apps/functions` elsewhere; confirm actual intended path during task.

### P0T7 - Run console lint, tests and build in CI
- Status: [x] Done (merged to dev/v2 as `51c4df3`; merge performed by Orchestrator per developer instruction)
- Suggested branch: `p0t7-console-ci-baseline`
- Roadmap item: `P0T7 Run lint, tests and build in CI` (console-scoped by developer instruction)
- Goal: CI enforces lint, tests, and build for console scope on pushes/PRs.
- Depends on: P0T1, P0T3-P0T6 should be green first (P0T2 skipped).
- Subtasks:
  - [x] Inspect existing GitHub Actions/workflows and package/nx scripts.
  - [x] Add/update CI workflow to run lint, tests, and build for console + dependencies (scope commands to console; do not touch/fix landing/popover libs).
  - [x] Ensure commands use workspace package manager (`pnpm`) and Nx where appropriate.
  - [x] If workspace-wide commands pull excluded libs, scope CI to console targets/projects instead of editing excluded libs.
  - [x] Verify workflow YAML/config locally as much as possible (static check) and document exact commands.
- Acceptance:
  - [x] CI workflow runs console-scoped lint, tests, and build.
  - [x] Workflow is deterministic and uses repo-approved commands.
  - [x] Excluded libs (`apps/landing`, `libs/landing`, `libs/shared/ui/popover`) are not modified.
- Notes/Risks:
  - Workspace-wide CI may fail due to excluded landing/popover areas; prefer console-scoped targets.

---

## P1 · A full day on mock data

**Phase goal:** An owner watches a whole day and agrees with the flow.
**Phase exit:** Owner walkthrough passes using mock data only (no Firebase).

### P1T1 - Replace PIN with password in schemas, AuthRepo and mock
- Status: [x] Done (merged to dev/v2 as `a8067d9`; merge performed by Orchestrator per developer instruction)
- Suggested branch: `p1t1-password-auth-contract`
- Roadmap item: `P1T1 Replace PIN with password in schemas, \`AuthRepo\` and mock`
- Goal: Move auth contract from PIN to email+password across domain and mock data-access.
- Depends on: P0 complete.
- Subtasks:
  - [x] Inventory PIN-based types/schemas/repos/mocks (`auth-credential`, user management, mock auth repo, seeds, QA accounts config).
  - [x] Design password-based contract changes (sign-in, activation/set-password, unlock/switch) with Zod validation.
  - [x] Update domain schemas/types and repository interfaces (`AuthRepo` and related) in a provider-neutral way.
  - [x] Update mock implementations and seed data to password model.
  - [x] Update/adjust affected console consumers to compile with new contract (minimal, within scope).
  - [x] Run affected typecheck/lint; record results.
- Acceptance:
  - [x] No PIN-based auth contract remains in active console auth flow.
  - [x] Mock auth supports password-based sign-in/activation path as defined.
  - [x] Domain/data-access interfaces stay provider-neutral and Zod-validated.
- Notes/Risks:
  - Cross-cutting; keep task focused on contract + mock + compile-safe consumers.

### P1T2 - Update sign-in, activation and lock screens
- Status: [x] Done (merged to dev/v2 as `212da85`; merge performed by Orchestrator per developer instruction)
- Suggested branch: `p1t2-password-auth-ui`
- Roadmap item: `P1T2 Update the sign-in, activation and lock screens`
- Goal: UI supports password flow (no PIN UX) using existing console patterns.
- Depends on: P1T1.
- Subtasks:
  - [x] Update sign-in screen to email + password.
  - [x] Update activation flow to activation code + set password (per roadmap).
  - [x] Update lock screen unlock to password for same user.
  - [x] Keep Material components/semantics, accessibility, and mobile-first layout.
  - [x] Ensure error/notification handling uses existing notification patterns.
  - [x] Run affected typecheck/lint/build checks.
- Acceptance:
  - [x] Sign-in/activation/lock screens work with password model in mock mode.
  - [x] No PIN UI remains in these screens.
  - [x] A11y/focus/keyboard behavior preserved.

### P1T3 - Add switch user to the lock screen
- Status: [x] Done (merged to dev/v2 as `495a501`; merge performed by Orchestrator per developer instruction)
- Suggested branch: `p1t3-lock-screen-switch-user`
- Roadmap item: `P1T3 Add switch user to the lock screen`
- Goal: Support switching staff from lock screen with clear session rules.
- Depends on: P1T2.
- Subtasks:
  - [x] Show staff who have signed in on this tablet (mock/local source as appropriate).
  - [x] Same person unlocks with password; different person signs in and replaces session.
  - [x] Preserve unfinished cart on lock; clear cart when a different user signs in.
  - [x] Ensure lock screen reveals no customer details in widgets/visible content.
  - [x] Keep UX consistent with console visual language and Material patterns.
- Acceptance:
  - [x] Switch-user flow works in mock mode.
  - [x] Session/cart rules match roadmap.
  - [x] No customer details exposed on lock screen.

### P1T4 - Stock reduction, local-time receipts, store-name setting
- Status: [x] Done (merged to dev/v2 as `132a919`; merge performed by Orchestrator per developer instruction)
- Suggested branch: `p1t4-order-stock-receipt-fixes`
- Roadmap item: `P1T4 Reduce stock on payment, use local time on receipts, take the store name from settings`
- Goal: Fix day-flow business behavior in mock mode.
- Depends on: P0T4 recommended.
- Subtasks:
  - [x] Reduce product stock when payment completes (mock repo), with safe validation.
  - [x] Use local time on receipts (while preserving stored timestamps as needed).
  - [x] Source store name from settings (not hardcoded value).
  - [x] Update UI/receipt rendering to reflect settings/local time.
  - [x] Verify no double-reduction on obvious retry path in mock flow (best-effort within mock constraints).
- Acceptance:
  - [x] Stock decreases on completed payment.
  - [x] Receipt shows local time.
  - [x] Receipt/store display uses configured store name.

### P1T5 - Make orders live and page them with "Load more"
- Status: [x] Done (merged to dev/v2 as `6df63ac`; merge performed by Orchestrator per developer instruction)
- Suggested branch: `p1t5-live-orders-pagination`
- Roadmap item: `P1T5 Make orders live and page them with "Load more"`
- Goal: Orders list updates live and supports incremental loading.
- Depends on: P1T4 recommended.
- Subtasks:
  - [x] Add/extend repository interface for live orders stream + paged loading contract (provider-neutral).
  - [x] Implement mock live updates and "Load more" pagination.
  - [x] Update orders UI to consume live stream and append/load-next-page behavior.
  - [x] Preserve existing filters/status UX and loading/empty states.
  - [x] Verify no duplicate items / ordering regressions.
- Acceptance:
  - [x] New/updated orders appear live in mock mode.
  - [x] "Load more" loads older pages correctly.
  - [x] Existing orders screen behavior remains intact.

### P1T6 - Keep mock data after reload (`persistDb`)
- Status: [x] Done (merged to dev/v2 as `6fbee84`; merge performed by Orchestrator per developer instruction)
- Suggested branch: `p1t6-persist-mock-db`
- Roadmap item: `P1T6 Keep mock data after a reload (\`persistDb\`)`
- Goal: Mock-mode data survives browser reload for realistic walkthroughs.
- Depends on: P1T5 recommended.
- Subtasks:
  - [x] Identify mock DB/state bootstrap and persistence points.
  - [x] Implement/enable `persistDb` (or equivalent) with safe versioning/reset behavior.
  - [x] Ensure persisted state includes orders/auth-relevant mock session data needed for walkthrough continuity.
  - [x] Add a safe dev reset path if needed (documented, minimal).
  - [x] Verify reload preserves data and app still starts cleanly when storage is empty/corrupt.
- Acceptance:
  - [x] Mock data persists across reload.
  - [x] Corrupt/missing persisted state falls back safely.
  - [x] No blocking regressions in mock startup.

### P1T7 - Owner walkthrough and roadmap update
- Status: [x] Done (developer-confirmed walkthrough pass on mock; docs updated on branch `p1t7-owner-walkthrough-update`)
- Suggested branch: `p1t7-owner-walkthrough-update`
- Roadmap item: `P1T7 Walk through the day with an owner and update this roadmap`
- Goal: Validate the full-day flow with owner feedback and capture updates.
- Depends on: P1T1-P1T6.
- Subtasks:
  - [x] Prepare walkthrough script covering roadmap "A day at the shop" steps.
  - [x] Run walkthrough with owner (developer coordinates owner session).
  - [x] Record findings/gaps/decisions.
  - [x] Update `docs/roadmap.md` (and this reference file if needed) based on confirmed feedback.
  - [x] Create follow-up tasks for P4T6/P2+ adjustments as needed.
- Acceptance:
  - [x] Walkthrough completed and feedback recorded.
  - [x] Roadmap/docs updated to reflect agreed flow.
- Notes/Risks:
  - Owner walkthrough passed (2026-12-31, mock). Gap noted: kitchen ticket/print flow not available in UI yet (tracked under P4T1).

---

## P2 · Real accounts

**Phase goal:** Two test stores cannot see each other's data.
**Phase exit:** Auth + workspace isolation proven with Firebase emulator/rules tests and real sign-in.

### P2T1 - Firebase project/emulator setup
- Status: [ ] Not started
- Suggested branch: `p2t1-firebase-setup`
- Roadmap item: `P2T1 Add \`firebase.json\`, emulators, dev and production projects, Firestore in \`asia-southeast2\``
- Depends on: P1 complete.
- Subtasks:
  - [ ] Add `firebase.json` and emulator config (Auth/Firestore/Functions as needed).
  - [ ] Configure dev/prod Firebase project aliases.
  - [ ] Set Firestore location to `asia-southeast2` (documented/configured as appropriate).
  - [ ] Add workspace scripts/docs for emulator startup.
- Acceptance:
  - [ ] Local emulators run with documented command.
  - [ ] Dev/prod project config exists.
  - [ ] Region choice (`asia-southeast2`) is explicit.

### P2T2 - Blaze plan + budget alert
- Status: [ ] Not started
- Suggested branch: `p2t2-firebase-blaze-budget`
- Roadmap item: `P2T2 Move to the Blaze plan, needed to deploy Functions, and set a budget alert`
- Depends on: P2T1.
- Subtasks:
  - [ ] Document Blaze/billing prerequisite and owner action steps.
  - [ ] Configure/record budget alert setup (or exact console steps if not IaC-managed).
  - [ ] Verify Functions deploy prerequisite is satisfied.
- Acceptance:
  - [ ] Blaze/budget alert status documented and confirmed by developer.
- Notes/Risks:
  - May require manual developer action in Firebase/Google Cloud console.

### P2T3 - Auth/workspace Functions
- Status: [ ] Not started
- Suggested branch: `p2t3-auth-workspace-functions`
- Roadmap item: `P2T3 Write new Functions: create workspace, create staff, activate, suspend`
- Depends on: P2T1, P2T2.
- Subtasks:
  - [ ] Define function contracts/inputs/outputs with Zod validation.
  - [ ] Implement `create workspace`, `create staff`, `activate`, `suspend`.
  - [ ] Reuse domain rules from `console/domain` where applicable.
  - [ ] Enforce auth/permission checks and workspace scoping.
  - [ ] Add emulator-callable local verification path.
- Acceptance:
  - [ ] All four functions exist and work in emulator.
  - [ ] Invalid input/auth cases are rejected safely.

### P2T4 - Security Rules with tests
- Status: [ ] Not started
- Suggested branch: `p2t4-firestore-security-rules`
- Roadmap item: `P2T4 Write Security Rules with tests, using workspace and permissions from custom claims`
- Depends on: P2T3.
- Subtasks:
  - [ ] Define Firestore data layout under `workspaces/{workspaceId}/...`.
  - [ ] Write rules using workspace + permissions from custom claims.
  - [ ] Add rules tests (allow/deny matrix for two workspaces, roles/permissions).
  - [ ] Verify no cross-workspace reads/writes.
- Acceptance:
  - [ ] Rules tests pass.
  - [ ] Cross-workspace access denied.

### P2T5 - Firebase AuthRepo (sign-in/lock/switch)
- Status: [ ] Not started
- Suggested branch: `p2t5-firebase-auth-repo`
- Roadmap item: `P2T5 Build the Firebase \`AuthRepo\`: sign-in, lock, switch user`
- Depends on: P2T3, P2T4.
- Subtasks:
  - [ ] Implement Firebase `AuthRepo` behind existing auth repository contract.
  - [ ] Support sign-in, lock, switch user with password flow.
  - [ ] Map claims/workspace context safely.
  - [ ] Keep mock repo working; no provider leakage into UI.
- Acceptance:
  - [ ] Firebase auth repo passes contract behavior in emulator/integration checks.
  - [ ] UI works through repo interface unchanged in shape.

### P2T6 - Production providers and per-repo selection
- Status: [ ] Not started
- Suggested branch: `p2t6-provider-registration`
- Roadmap item: `P2T6 Register providers in production and choose mock or Firebase per repository`
- Depends on: P2T5.
- Subtasks:
  - [ ] Add provider wiring to choose mock or Firebase per repository.
  - [ ] Register production Firebase providers/config.
  - [ ] Document env/config switching and safe defaults.
  - [ ] Smoke-check key flows in both modes.
- Acceptance:
  - [ ] Per-repo provider selection works.
  - [ ] Production config is wired and documented.

---

## P3 · First real sale

**Phase goal:** A sale is saved exactly once, even after a retry.
**Phase exit:** Real sale persists in Firebase with idempotent payment completion.

### P3T1 - Move categories and products to Firebase
- Status: [ ] Not started
- Suggested branch: `p3t1-firebase-catalog-repos`
- Roadmap item: `P3T1 Move categories and products to Firebase`
- Depends on: P2 complete.
- Subtasks:
  - [ ] Implement Firebase repos for categories/products behind existing interfaces.
  - [ ] Validate provider data with Zod at boundary.
  - [ ] Keep mock repos selectable.
  - [ ] Verify CRUD/list flows in console.

### P3T2 - Move orders to Firebase with live updates
- Status: [ ] Not started
- Suggested branch: `p3t2-firebase-orders-live`
- Roadmap item: `P3T2 Move orders to Firebase with live updates`
- Depends on: P3T1.
- Subtasks:
  - [ ] Implement Firebase orders repo with live stream + pagination.
  - [ ] Store orders under `workspaces/{workspaceId}/...`.
  - [ ] Ensure UI consumes same contract as mock.
  - [ ] Verify create/update/list/live behavior.

### P3T3 - `completePayment` Function (idempotent)
- Status: [ ] Not started
- Suggested branch: `p3t3-complete-payment-function`
- Roadmap item: `P3T3 \`completePayment\` Function: check totals, number the receipt, reduce stock, never charge twice`
- Depends on: P3T2.
- Subtasks:
  - [ ] Design idempotency key/request contract (tablet-generated IDs).
  - [ ] Validate totals/server-side checks; reject mismatches.
  - [ ] Number receipt, reduce stock, write payment/receipt atomically.
  - [ ] Ensure retries return same result (no double charge/stock reduction).
  - [ ] Add emulator/rules-compatible tests/checks per project policy.

### P3T4 - Offline/down-internet handling + safe retry
- Status: [ ] Not started
- Suggested branch: `p3t4-safe-retry-network-state`
- Roadmap item: `P3T4 Show when the internet is down and make retrying safe`
- Depends on: P3T3.
- Subtasks:
  - [ ] Detect/show offline or request-failure state clearly in UI.
  - [ ] Make payment/order submission retries idempotent from client side.
  - [ ] Prevent duplicate user actions during pending submission.
  - [ ] Verify retry after transient failure does not duplicate sale.

---

## P4 · Ready for one store

**Phase goal:** A full day closes with matching cash.
**Phase exit:** Store can operate daily with receipts, refunds, shift close, sold-out, and real data.

### P4T1 - Print receipts and kitchen tickets (browser)
- Status: [ ] Not started
- Suggested branch: `p4t1-browser-printing`
- Roadmap item: `P4T1 Print receipts and kitchen tickets through the browser`

### P4T2 - Refund paid order with owner approval
- Status: [ ] Not started
- Suggested branch: `p4t2-refund-owner-approval`
- Roadmap item: `P4T2 Refund a paid order with owner approval`

### P4T3 - Open/close shift with cash count
- Status: [ ] Not started
- Suggested branch: `p4t3-shift-cash-count`
- Roadmap item: `P4T3 Open and close a shift with a cash count`

### P4T4 - Sold-out switch for products
- Status: [ ] Not started
- Suggested branch: `p4t4-product-sold-out-switch`
- Roadmap item: `P4T4 Add a sold-out switch to products`

### P4T5 - Move users/roles/settings/images/reports to Firebase
- Status: [ ] Not started
- Suggested branch: `p4t5-firebase-remaining-repos`
- Roadmap item: `P4T5 Move users, roles, settings, images and reports to Firebase`

### P4T6 - Walkthrough additions (modifiers/tables/service charge)
- Status: [ ] Not started
- Suggested branch: `p4t6-walkthrough-additions`
- Roadmap item: `P4T6 Add what the walk-through showed, such as modifiers, tables or service charge`
- Notes/Risks:
  - Scope depends on P1T7 owner walkthrough; do not start without confirmed requirements.

---

## P5 · Pilot

**Phase goal:** Two weeks with no lost or doubled sale.
**Phase exit:** Pilot run completes with monitoring/backups/privacy checks.

### P5T1 - Error monitoring, backups, tested restore
- Status: [ ] Not started
- Suggested branch: `p5t1-monitoring-backups-restore`
- Roadmap item: `P5T1 Add error monitoring, backups and a tested restore`

### P5T2 - App Check and privacy review
- Status: [ ] Not started
- Suggested branch: `p5t2-app-check-privacy-review`
- Roadmap item: `P5T2 Add App Check and do a privacy review`

### P5T3 - Run one store for two weeks
- Status: [ ] Not started
- Suggested branch: `p5t3-pilot-run`
- Roadmap item: `P5T3 Run one store for two weeks`
- Notes/Risks:
  - Operational task; requires developer/store coordination and observation period.

---

## Planning notes / decisions (developer-confirmed)

- [x] **Console-only scope (developer instruction):** Do not touch/consume `apps/landing/`, `libs/landing/`, `libs/shared/ui/popover/`. Focus on `apps/console/` + its dependencies. If console/deps depend on those excluded libs, remove the dependency/usage. No confirmation needed; do not get stuck.
- [x] **P0T2 skipped:** landing-only task, out of console scope.
- [x] **Functions path mismatch (observed in P0T6):** roadmap mentions `apps/functions` in "Code rules" but repo currently has root `functions/` (`lib/` present on this branch before P0T6, no `src/`). P0T6 confirmed `main`/`origin/main` contain canonical `functions/src` (lib gitignored) and removed stale tracked `functions/lib` on `dev/v2` + added `functions/.gitignore`. Follow-up still open: sync `functions/src` from `main` into `dev/v2` (developer decision).
- [ ] **Verify command is `none`:** with unit tests disabled and no verify script, Reviewer/Programmer will rely on scoped console typecheck/lint/build/test commands per task (per PROJECT verification matrix).

## Suggested execution order (strict)

1. P0T1 -> P0T3 -> P0T4 -> P0T5 -> P0T6 -> P0T7 (P0T2 skipped; P0T6 can be swapped earlier if independent)
2. P1T1 -> P1T2 -> P1T3 -> P1T4 -> P1T5 -> P1T6 -> P1T7
3. P2T1 -> P2T2 -> P2T3 -> P2T4 -> P2T5 -> P2T6
4. P3T1 -> P3T2 -> P3T3 -> P3T4
5. P4T1/P4T2/P4T3/P4T4 can be sequenced by dependency after P3; P4T5 after Firebase repo patterns stabilize; P4T6 only after P1T7 feedback
6. P5T1 -> P5T2 -> P5T3
