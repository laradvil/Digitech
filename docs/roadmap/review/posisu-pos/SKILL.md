---
name: posisu-pos
description: Use when designing, reviewing, or implementing Project Posisu point-of-sale business flows, especially orders, payment, identity, access, workspace data, catalog resources, reports, or the planned Firebase adapter.
---

# Project Posisu POS Development

Use this skill for Posisu-specific POS work. It adapts the modular, multi-tenant, strict-isolation, atomic-business-operation ideas of the linked [ERP POS skill](https://www.skills.sh/pphatdev/erp-prompt/point-of-sale) to this repository. It is not a port of that skill's Laravel/Nuxt/PrimeVue stack.

## Read current sources of truth

Before planning a change, read:

1. The [roadmap index](../../README.md), [Phase 00 plan](../../00-Auth/PLAN.md), [Auth contracts](../../00-Auth/CONTRACT.md), and root [repository contract](../../../../CONTRACT.md).
2. The [business flow review](../BUSINESS-FLOW-REVIEW.md) when touching a flow covered by the audit; check the live implementation before treating an audit finding as current.
3. Feature routes, domain schemas, repository contracts, mock implementations, and existing feature UI for the affected flow.

The current roadmap and repository contract outrank this skill. Former checklists are archived and do not set current scope. Read archived phases only when a specific historical decision is relevant.

## Posisu architecture and stack

- Frontend: Angular standalone components and Router, strict TypeScript, Angular signals/computed state, Angular Material controls, Tailwind CSS v4, Transloco, and Zod validated shared-domain schemas.
- Workspace: Nx monorepo managed with pnpm. Explore through Nx workspace tooling; run tasks through `pnpm nx` when the user requests verification.
- Current data path: provider-neutral abstract repositories in `libs/console/data-access`, implemented by `libs/console/data-access-mock`. Keep feature components independent of mock or future provider details.
- Future backend: production repository provider is not selected. Firebase Authentication, Firestore, Storage, Security Rules, and trusted Cloud Functions/server operations are planned for a later production phase. Do not imply Firebase is configured or treat client code/security rules alone as sufficient for privileged atomic operations.
- UI: follow the Orders feature composition and established shared UI. Preserve Posisu's cyberpunk/Steam Big Picture design, mobile-first behavior, loose and compact density, accessibility, keyboard/focus behavior, and reduced motion.

Load the repository `angular-developer`, `typescript-advanced-types`, and `zod` skills as relevant. Follow the local contract's styling, Angular Material, validation, reuse, and verification requirements. In particular, do not run build, lint, or tests during feature implementation; the developer runs them and confirms results.

## Business-flow rules

- Model complete business actions as domain operations with validated inputs and outputs. Re-read actor, active workspace, current resource state, and authorization at the repository/trusted boundary; never rely on a hidden button, route guard, stale UI state, or caller-supplied actor/workspace identifiers.
- Default to deny. Scope every workspace-owned read, write, aggregate, search, export, and batch operation to the resolved active workspace. Apply cashier-to-order assignment constraints to list, detail, statistics, filters, and mutations, not only page navigation.
- Keep tenant identity and actor attribution explicit in persisted business records. Distinguish immutable historical attribution (creator/original cashier) from mutable responsibility (current assignee) when the domain needs both.
- Make multi-record transitions atomic. For checkout, payment, refund, inventory movement, workspace onboarding, or account lifecycle, persist all coupled records or none. Revalidate stale state and reject duplicates/idempotently resolve retries. Surface typed failures and preserve retry/cancel behavior.
- Treat a scanned payment artifact, client assertion, or manual cashier confirmation as evidence/input, not independent proof of external settlement. Production payment state must come from provider verification at a trusted boundary. Never simulate a real settlement in mock mode.
- Keep authentication, account lifecycle, authorization, and session state distinct. Never persist raw credentials or trust client-controlled roles, workspace membership, grants, cashier assignments, or audit events. Re-evaluate access and invalidate sessions when membership, status, or grants are revoked.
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
