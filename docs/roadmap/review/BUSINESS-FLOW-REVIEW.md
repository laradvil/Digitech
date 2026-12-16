# Posisu POS Business Flow Review

**Review basis:** repository docs and feature/repository structure as inspected on 2026-12-16, compared with the linked [pphatdev ERP POS skill](https://www.skills.sh/pphatdev/erp-prompt/point-of-sale). The linked skill page itself was inaccessible to the browsing tool; comparison therefore uses the public indexed repository description (modular ERP, multi-tenant isolation, atomic business logic) and the target page's POS framing. This is a principles-level adaptation, not a claim that every source instruction was available for inspection. This review describes the previous flows and does not constrain the new Auth-first refactor.

## Current flow map

### Authentication and account lifecycle

1. Public `/signin` accepts handle/email and a six-digit PIN. Mock auth resolves global ADMIN to the selected/default workspace and other accounts to their assigned workspace; access determines the landing route.
2. Pending accounts activate with an administrator-issued single-use, 24-hour code and enroll a PIN. ADMIN/OWNER can provision workspace users; global ADMIN creates a workspace together with its initial pending OWNER.
3. Five failed PIN attempts cause a five-minute cooldown. Pending and suspended accounts cannot sign in. PIN reset returns the account to pending activation and invalidates active sessions; activation code reissue/revocation is supported.
4. Inactivity/manual lock keeps the identity and workspace; the same user's PIN unlocks. Sign-out is separate. Personal preferences/widgets are per-user; access settings are workspace-wide and restricted.
5. Users, role/grant edits, suspension/reactivation, activation-code maintenance, and PIN resets are administrator workflows with audit history and last-active-OWNER/self-escalation protections.

### Workspace and resource management

1. Global ADMIN creates a workspace and initial OWNER invitation in a single setup operation. Workspace is setup-pending until the OWNER activates; then it becomes ready.
2. ADMIN may select an active workspace. Workspace users are bound to one workspace. Workspace-owned repositories are expected to resolve and enforce active workspace scope.
3. Access uses a closed resource/action grant catalog with default-deny, locked built-in roles, custom workspace roles, and a single role per user. Users and role/grant management are separate areas.
4. Current repository contracts cover auth, workspaces, orders, products/categories, users/preferences, access control/audit, images/tags/presets, reports, translation catalogs, and lock-screen widgets. The production roadmap explicitly calls for trusted server enforcement and Firestore/Storage rules.

### Sales and payment

1. Cashier creates a pending order from catalog items, optional customer name, and discount; draft changes are guarded when leaving the new-order route.
2. Orders are listed/filtered by status/date and cashier access rules. Pending orders can be paid or canceled; bulk payment is cash-only.
3. Single-order payment offers cash, card, e-wallet, and QRIS mock workflows. QRIS image decoding and EMVCo checks happen locally; scanning is not treated as proof of settlement. Explicit cashier confirmation leads to one atomic mock operation creating payment, transaction, receipt and order status update.
4. Receipt printing is available after payment. Reports/history read transaction data. Inventory movement is not in the current repository list or production data model.

## Findings: authentication, authorization, and workspace resources

Items below are actionable gaps, flaws, or production risks. “Missing/unspecified” means no end-to-end flow or policy was found in the inspected active docs/contracts; it is not a claim that no partial UI exists. Severity reflects business/security impact.

| Priority | Status | Finding and impact | Recommended resolution |
| --- | --- | --- | --- |
| P0 | Production gap | Firebase Auth/Firestore/Storage and a trusted server boundary are not implemented. The former production checklist defers provider selection and explicitly requires server-side authorization. Client guards and mock repository checks cannot protect production data. | Decide Firebase-only versus hybrid; define callable/Cloud Function or API boundaries for privileged writes and atomic workflows; deploy least-privilege Firestore/Storage rules and emulator tests before production data. |
| P0 | Production gap | PIN is a product credential policy, but Firebase Auth does not natively make a six-digit PIN a safe password equivalent. The mock's salted PBKDF2 hash/cooldown cannot simply be moved into Firestore/client state. | Specify trusted PIN verification, rate limiting, identity binding, recovery and session reauth at a trusted service/provider boundary. Never store raw PIN or a client-verifiable PIN hash. Consider an identity-provider-compatible credential strategy. |
| P0 | Production gap | Resource authorization must be enforced on queries and mutations, not merely route/menu visibility. Firestore rules cannot filter a broad query after retrieval; query shape and rule predicates must align. | For every collection/subcollection, define workspace path/tenant field, actor source, allowed query constraints and write invariants. Test cross-tenant list/detail/aggregate/search/export and batch access against Firebase Emulator. |
| P0 | Policy gap | ADMIN is global but acts in a selected workspace. The model needs explicit boundaries for platform-wide operations versus selected-workspace operations; a stale/tampered active workspace must never expand access. | Treat selected workspace as context only; resolve ADMIN privilege from trusted identity and validate target workspace on every operation. Log workspace switches and admin actions. Explicitly prohibit client-supplied workspace IDs from being authoritative. |
| P1 | Current documented defect | Shell account-menu sign-out clears the session before the New Order discard guard. Choosing “Keep draft” cancels navigation but leaves the user signed out on the terminal route. The guide documents this race. | Make sign-out a route-level confirmed transition that commits only after discard confirmation, or restore the locked session on cancellation. Add a regression flow for both shell and lock-screen sign-out. |
| P1 | Inconsistency | The guide describes a seeded activation code as expiring at end-of-2027, while the policy says activation codes expire 24 hours after issue. This fixture can mislead review of expiry behavior. | Clarify that it is a test fixture exception and enforce fixture-only configuration, or seed a deterministic issue/expiry pair satisfying the same 24-hour rule. |
| P1 | Policy gap | ADMIN workspace switching and live data refresh are called out, but the reviewed guidance does not specify what happens to unsaved drafts, in-flight writes, cached screens, dialogs or browser history when switching tenants. | Define a tenant-context transition that cancels/blocks in-flight work, clears tenant-scoped stores/cache, closes sensitive overlays, rechecks grants, and handles unsaved drafts before switch. |
| P1 | Policy gap | Account recovery depends on ADMIN/OWNER PIN reset and manual one-time code delivery; there is no self-service or platform-level recovery/owner lockout path documented. Loss of the only OWNER or global ADMIN could strand a workspace/platform. | Define recovery and emergency break-glass procedures, identity proof, dual control or delayed action, notifications, audit, and safe rotation. Preserve the last-OWNER invariant while providing an authorized recovery path. |
| P1 | Missing/unspecified | No MFA/step-up authentication is specified for global ADMIN, workspace access changes, owner lifecycle, or other high-impact actions. | Decide threat model and require stronger reauthentication/MFA for sensitive operations in production; bind step-up to action and expiry. |
| P1 | Missing/unspecified | Session revocation across multiple browser tabs/devices, token expiry/refresh, stolen session response and revocation propagation are not fully described by the local mock session contract. | Define server-verifiable sessions, revocation/version checks, cross-tab synchronization, max lifetime, refresh policy, and reauth triggers. Test suspension/reset/grant revocation while another tab is active. |
| P1 | Risk | Inactivity lock is user-configurable. A long timeout may be unsafe on a shared POS terminal, and browser reload resets the inactivity window by design. | Define workspace/platform maximum and shared-device default; clarify lock-on-background/device handoff behavior. Ensure server session expiration is independent of client timers. |
| P1 | Missing/unspecified | Activation code delivery is manual copy/paste. The flow needs operational controls against wrong-recipient disclosure, support impersonation, code leakage in clipboard/screenshots, and repeated issue abuse. | Document trusted delivery, rate limits, redacted logs, one-time reveal behavior, expiry/revocation notification, and administrator confirmation of recipient. Use an approved delivery provider later. |
| P1 | Missing/unspecified | Access audit schema exists, but retention, export, tamper evidence, actor/session/device metadata, sensitive-field redaction, and alerting for privilege changes are unspecified. | Define audit event coverage and retention; write only from trusted boundary; immutable storage/retention controls and alerts for role, grant, owner, workspace, and credential changes. |
| P1 | Missing/unspecified | Resource/action catalog currently has coarse `catalog:manage` and no clear explicit resources for payments/refunds, inventory/stock, customers, receipt access, or workspace settings. This can overgrant or leave future modules without precise authorization. | Version a resource catalog before adding modules. Split read/manage/action grants where risk differs; define immutable invariants (cashier assignment, workspace boundaries) independently of grants. |
| P1 | Missing/unspecified | Image policy explicitly distinguishes `images:read` from `images:manage`, but production storage behavior, MIME/content validation, malware scanning, size limits, orphan cleanup, and private download authorization need operational detail. | Enforce path ownership and read/manage rules in Storage plus trusted metadata checks; validate content bytes and dimensions, use short-lived access where needed, clean orphaned variants. |
| P2 | Missing/unspecified | Role/grant changes are live-re-evaluated, but concurrent edits, stale editor submissions, role archival while assigned, and atomic role update + audit behavior need explicit conflict rules. | Use version/ETag preconditions and atomic trusted operation; refuse archive while assigned or define an audited migration. Verify actor still holds the grant at commit time. |
| P2 | Missing/unspecified | Workspace setup is atomic in mock mode, but duplicate slug/name races, failed initial invitation delivery, workspace suspension/closure, deletion/retention and export are not specified. | Define idempotency and uniqueness constraints, setup rollback/retry, lifecycle states and data retention/export before production onboarding. |
| P2 | Deferred | There is no confirmed cashier handoff flow; Draft I proposes it. Current assignment ownership can prevent a coworker from completing a departing cashier's orders. | Activate the draft only after defining current assignee vs original cashier attribution, atomic batch handoff, audit, recipient eligibility and concurrent payment behavior. |

## Findings: core commerce and operations

| Priority | Status | Finding and impact | Recommended resolution |
| --- | --- | --- | --- |
| P0 | Production gap | Mock payment confirmation records a business action but cannot establish external card/e-wallet/QRIS settlement. The checklist correctly defers provider verification. | Integrate a PSP/provider with signed webhook verification, idempotency, reconciliation and trusted order transition. Distinguish authorized, pending, settled, failed, reversed and disputed states. |
| P1 | Missing/unspecified | Refunds, voids/reversals, partial refunds, paid-order cancellation, duplicate provider callbacks and reprint/reopen were explicitly incomplete in the former production checklist. | Define payment/order/receipt state machine and accounting invariants; implement audited idempotent refund workflow with permission and reason, provider references and reports. |
| P1 | Missing | Inventory/stock was out of scope in the former production checklist and absent from current repo contracts, despite being a core POS consequence. Paid/canceled orders did not have a documented stock reservation/decrement/restock flow. | Decide whether inventory is in product scope. If yes, model stock ledger movements, reservations, out-of-stock policy, location scope, returns/restocks and atomic order/payment integration. Do not infer stock from mutable product quantity alone. |
| P1 | Deferred | Business-day sessions, timezone, close summaries and pending-order carryover appeared only in the former Draft II. Calendar date filters may not match operational cash shifts. | Define workspace timezone, exact boundary behavior, historical immutability and action-time attribution before activating. Keep creation time distinct from payment/cancellation time. |
| P1 | Missing/unspecified | No cash drawer/shift opening float, cash-in/out, close count, variance, cashier reconciliation or multi-cashier drawer policy found. This limits cash accountability. | Decide terminal vs cashier drawer ownership and define opening/closing, movements, expected cash calculation, variance approval and immutable audit records. |
| P1 | Missing/unspecified | Card/e-wallet are documented as manual offline payments with cashier verification. No terminal/provider reference, settlement confirmation, reconciliation or duplicate protection beyond mock operation is described. | Keep status explicitly unverified/manual until a provider flow exists; record authorized evidence and reconcile to provider settlement. Never report as externally settled solely from cashier assertion. |
| P1 | Missing/unspecified | Taxes, service charges, price lists, currency precision/rounding, discount authorization and discount audit/limits are not settled in active flow docs. | Define jurisdiction/business configuration and deterministic money arithmetic with minor units/decimal policy. Recalculate and validate totals at trusted boundary; audit overrides. |
| P1 | Missing/unspecified | Customer is a free-form name on an order; no customer identity, duplicate resolution, privacy/retention, loyalty, credit or receipt-consent lifecycle is defined. | Keep walk-in flow explicit; decide whether customer records are in scope and establish minimum data, access, retention, consent and merge rules before expansion. |
| P1 | Missing/unspecified | New order draft persistence/offline behavior and recovery after reload, app crash, network interruption or concurrent terminal use are not defined. | Define draft persistence/ownership, conflict strategy, idempotency key and recovery UX. If offline-first is not supported, clearly block and preserve safe retry behavior during connectivity loss. |
| P1 | Risk | Payment operation is intended atomic, but production Firestore transaction limits and external PSP calls cannot be one database transaction. | Use a state machine/outbox or callable operation: reserve/mark pending transactionally, call provider, verify callback, finalize exactly once, and reconcile abandoned pending operations. |
| P2 | Missing/unspecified | Receipt printing is present, but receipt lookup/access control, locale/tax identity, sequence numbering, printer failure/retry, duplicate prints and reprint audit are incomplete. | Define legally required receipt fields and sequence policy; distinguish print failure from payment failure; audit reprints and protect customer data. |
| P2 | Missing/unspecified | Product/category/image management exists, but price history, effective dates, product archival with historical order snapshots, barcode/unit/variant handling and price-change concurrency are not clearly defined. | Preserve immutable order-line snapshots and define catalog lifecycle, barcode uniqueness, units/variants and price effective time. |
| P2 | Missing/unspecified | Report definitions, timezone, gross/net, discounts, cancellations, refunds, tax and settlement timing are not fully specified; Draft II calls out calendar-date vs session ambiguity. | Publish metric definitions and test reports against ledger events. Use payment/refund/cancel timestamps and explicit timezone/session semantics. |
| P2 | Missing/unspecified | No durable production backup/restore, deletion, retention, export or disaster recovery policy appears in the inspected POS checklist. | Define RPO/RTO, backup and restore drills, tenant export/deletion, retention and audit preservation before launch. |

## Flow-level risks to keep visible

- **Sign-out guard mismatch was documented** in the [legacy authentication guide](../.archives/legacy-instructions/guides/AUTHENTICATION.md); verify it against the current implementation before refactoring.
- **Firebase security is future work**, not implemented; mock checks are useful contract behavior but do not establish production authorization.
- **Dashboard, Inventory, User Profile and some receipt behavior were explicitly optional/deferred** in the former production checklist; treat scope as a product decision, not an accidental omission.
- **UI tests and payment/receipt persistence coverage remain unchecked** in the archived Phase 7 checklist. That is historical verification debt, not proof that current code is broken.
- The flow review is based on visible repo docs and contracts, not a full line-by-line security audit of every mock repository. Before production, perform a targeted boundary-by-boundary implementation review and Firebase Emulator verification.

## Suggested sequencing

1. Fix and verify the documented sign-out/discard defect and align activation-code fixture semantics.
2. Decide product scope for inventory, shift/cash reconciliation, refunds and business-day sessions; close high-impact policy questions before expanding UI.
3. Complete mock contracts and adversarial flow coverage for the approved scope, including replays, stale state, workspace switching, multi-tab revocation and atomic failure.
4. Select a trusted production architecture and define the authorization matrix, tenant data model, PIN/session strategy, audit policy and payment state machine.
5. Implement Firebase adapters and trusted operations behind existing provider-neutral contracts; validate rules and queries with the emulator, then stage with production-like data and reconciliation.

## Repository references

- [Repository contract](../../../CONTRACT.md)
- [Former development checklist](../.archives/legacy-checklist/README.md)
- [Former production checklist](../.archives/legacy-checklist/prod/checklist-prod.md)
- [Former Phase 10: onboarding and dynamic access](../.archives/legacy-checklist/.archives/07-phase-10.md)
- [Former Phase 7: QRIS payment](../.archives/legacy-checklist/.archives/04-phase-7.md)
- [Former Draft I: cashier handoff](../.archives/legacy-checklist/drafts/draft-1.md)
- [Former Draft II: business-day sessions](../.archives/legacy-checklist/drafts/draft-2.md)
- [Legacy authentication guide](../.archives/legacy-instructions/guides/AUTHENTICATION.md)
- [Legacy workspace onboarding guide](../.archives/legacy-instructions/guides/WORKSPACE-ONBOARDING.md)
- [`libs/console/data-access/src/lib/repos/`](../../../libs/console/data-access/src/lib/repos/) — provider-neutral repository contracts
- [`libs/console/data-access-mock/`](../../../libs/console/data-access-mock/) — current mock provider
