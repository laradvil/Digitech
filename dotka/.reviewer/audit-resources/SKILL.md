---
name: posisu-pos
description: Use when designing, reviewing, or implementing Project Posisu point-of-sale business flows, especially orders, payment, identity, access, workspace data, catalog resources, reports, or the planned Firebase adapter.
---

# Project Posisu POS Development

Use this skill for Posisu-specific POS work. It adapts the modular, multi-tenant, strict-isolation, atomic-business-operation ideas of the linked [ERP POS skill](https://www.skills.sh/pphatdev/erp-prompt/point-of-sale) to this repository. It is not a port of that skill's Laravel/Nuxt/PrimeVue stack.

## Read current sources of truth

Before planning a change, read:

1. The [roadmap index](../../../docs/roadmap/README.md), [Phase 00 plan](../../../docs/roadmap/00-Auth/PLAN.md), [Auth contracts](../../../docs/roadmap/00-Auth/CONTRACT.md), and root [repository contract](../../../CONTRACT.md).
2. The [business flow review](./history/17-dec-2026.md) when touching a flow covered by the audit; check the live implementation before treating an audit finding as current.
3. Feature routes, domain schemas, repository contracts, mock implementations, and existing feature UI for the affected flow.

The current roadmap and repository contract outrank this skill. Former checklists are archived and do not set current scope. Read archived phases only when a specific historical decision is relevant.

## Posisu architecture and stack

- Frontend: Angular standalone components and Router, strict TypeScript, Angular signals/computed state, Angular Material controls, Tailwind CSS v4, Transloco, and Zod validated shared-domain schemas.
- Workspace: Nx monorepo managed with pnpm. Explore through Nx workspace tooling; run tasks through `pnpm nx` when the user requests verification.
- Current data path: provider-neutral abstract repositories in `libs/console/data-access`, implemented by `libs/console/data-access-mock`. Keep feature components independent of mock or future provider details.
- Phase 00 backend: Firebase is the selected provider. Implement the Firebase Auth email/password adapter, Identity Platform TOTP MFA for platform ADMINs, Firestore/Storage rules, and trusted operations against the approved contracts. Verify TOTP end to end in a dedicated non-production Firebase/Identity Platform project. Production rollout/configuration and migration remain separate; do not imply they are complete. Do not treat client code/security rules alone as sufficient for privileged atomic operations.
- UI: follow the Orders feature composition and established shared UI. Preserve Posisu's cyberpunk/Steam Big Picture design, mobile-first behavior, loose and compact density, accessibility, keyboard/focus behavior, and reduced motion.

Load the repository `angular-developer`, `typescript-advanced-types`, and `zod` skills as relevant. Follow the local contract's styling, Angular Material, validation, reuse, and verification requirements. In particular, do not run build, lint, or tests during feature implementation; the developer runs them and confirms results.

## Business-flow rules

- Model complete business actions as domain operations with validated inputs and outputs. Re-read actor, active workspace, current resource state, and authorization at the repository/trusted boundary; never rely on a hidden button, route guard, stale UI state, or caller-supplied actor/workspace identifiers.
- Auth onboarding is invite-only: the first platform ADMIN comes from a one-time restricted trusted bootstrap with verified email, password setup, and TOTP before access; disable bootstrap after use. Platform ADMIN invites the initial workspace OWNER, and workspace OWNER invites members. There is no public self-sign-up; invitees verify email and set a password before activation. A new workspace remains pending/unusable until its initial OWNER activates. Invitation links are one-time, email-bound, and expire after 7 days; the inviter may revoke/reissue them, with trusted audit and notification. Check these rules against the Phase 00 contract.
- On shared POS terminals, auto-lock sessions after 15 minutes idle and require full email + password sign-in after 12 hours maximum session age. Idle lock retains current identity/email and requires online password-only unlock; absolute expiry requires full sign-in.
- Workspace OWNER may invite, suspend/revoke members, and assign roles/grants only within owned workspaces; never allow cross-workspace administration or owner assignment of the global platform ADMIN role. Prevent removal/suspension of the last active OWNER until another eligible OWNER is active. Platform ADMIN has broad platform-wide write authority; audit every admin write.
- Default to deny. Scope every workspace-owned read, write, aggregate, search, export, and batch operation to the resolved active workspace. Apply cashier-to-order assignment constraints to list, detail, statistics, filters, and mutations, not only page navigation.
- Keep tenant identity and actor attribution explicit in persisted business records. Distinguish immutable historical attribution (creator/original cashier) from mutable responsibility (current assignee) when the domain needs both.
- Make multi-record transitions atomic. For checkout, payment, refund, inventory movement, workspace onboarding, or account lifecycle, persist all coupled records or none. Revalidate stale state and reject duplicates/idempotently resolve retries. Surface typed failures and preserve retry/cancel behavior.
- Treat a scanned payment artifact, client assertion, or manual cashier confirmation as evidence/input, not independent proof of external settlement. Production payment state must come from provider verification at a trusted boundary. Never simulate a real settlement in mock mode.
- Use Firebase Authentication's native email/password provider and password policy with a six-character minimum and no additional character-class requirements, as specified by the Phase 00 plan and Auth contract. Mock auth uses fake seeded credentials and a mock TOTP challenge for ADMIN only, never real account credentials or production factors. Require TOTP MFA through Firebase Authentication with Identity Platform for every platform ADMIN sign-in, and complete enrollment before granting that role. Require current-password reauthentication for credential changes only. Platform ADMIN has broad platform-wide administrative write authority in Phase 00; all admin writes must pass through trusted checks and be audited. Admins may initiate Firebase password-reset emails and access transfers, but cannot view or directly set passwords; audit and notify on these actions. Production credential authentication, including sign-in and unlock, requires online verification by Firebase Auth; offline production sign-in and unlock are unsupported pending an approved secure alternative. The development mock may locally simulate sign-in and unlock with fake seeded credentials only. Locking preserves the current user's authenticated identity, email, and existing session context while hiding protected content. Unlock asks only for that user's password and restores content only after trusted verification and session/access revalidation. Wrong passwords or an unavailable provider leave the user locked; expired or revoked sessions return to email + password sign-in. Production connectivity loss does not force logout or lock an existing session before normal expiry; fresh sign-in and unlock remain blocked offline. Broader offline-specific behavior is deferred. Explicit logout clears the identity/email context. Never persist raw passwords or trust client-controlled roles, workspace membership, grants, cashier assignments, or audit events. Re-evaluate access and invalidate sessions when membership, status, or grants are revoked.
- Keep audit records attributable, workspace-scoped, queryable, and append-only where policy requires. Do not permit a client to forge or rewrite security-relevant audit history.
- Validate all external/provider data with shared Zod schemas at trust boundaries. Keep provider SDK types and Firebase-specific details behind provider adapters.

## Workflow

1. Identify the user journey, actors, resource ownership, state transitions, and failure/retry paths.
2. Reconcile the request with current contracts and implementation; note explicitly deferred or unspecified behavior rather than silently inventing policy.
3. Update or reuse domain schemas and provider-neutral repository operations before UI wiring. Include tenant and authorization rules in the operation contract.
4. Implement mock-first unless the active production roadmap explicitly permits provider work. Keep mock and future provider behavior contract-compatible.
5. Include denied access, cross-workspace access, stale state, duplicate submission, partial failure, lifecycle changes, and session revocation in the flow design.
6. Follow the UI and documentation requirements in the repository contract. Do not mark checklist work complete without developer-reported build, lint, and test success.

For a flow audit, report each item as **implemented**, **deferred**, **missing/unspecified**, or **observed defect**, and cite local file paths or checklist entries. Separate confirmed current defects from risks that need policy or production decisions.
