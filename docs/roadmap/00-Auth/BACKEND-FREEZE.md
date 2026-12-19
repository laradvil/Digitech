# Phase 00 — Backend Freeze Evidence Pack

Evidence for the Section E backend freeze gate in [`PLAN.md`](./PLAN.md), so
the project owner can make the freeze decision (Section E item 6) from one
traceable document.

This pack **does not freeze anything and ticks nothing**. Every PLAN.md
checkbox is left exactly as found; item 6 remains the project owner's
decision. Counts below were verified by inspection of the tree at pack
creation; suite pass results are as recorded by the Reviewer in the cited
commits/checklists (this task ran no suites).

## Evidence by Section E item

### E1 — Domain schemas, repository operations, error semantics, trust boundaries, and invariants reviewed and stable

- Policy/threat model: [`POLICY.md`](./POLICY.md) — commit `216c665`
  (task `phase-00/auth-policy`).
- Auth vocabulary and invariants: [`CONTRACT.md`](./CONTRACT.md) (repo root
  `CONTRACT.md` for project-wide rules).
- Provider-neutral schemas, inferred types, evaluators (actor resolution,
  authorization, clock/expiry, audit redaction): `libs/console/domain/src`
  (`schemas/`, `auth-authorization.ts`, `auth-clock.ts`, `access-policy.ts`,
  `access-evaluator.ts`) — commits `0aa9378` (schemas), `2742c5a`
  (repository contracts/operation schemas), `8cb3b70` (audit/query/clock
  conformance).
- Conformance scenario catalogue (unauthorized, stale, duplicate, expired,
  revoked, cross-workspace, concurrent, connectivity loss):
  [`CONFORMANCE.md`](./CONFORMANCE.md) — commit `8cb3b70`.
- Repository contract: `Phase00AuthRepo` and operation/idempotency schemas
  in `libs/console/domain`, consumed unchanged by both mock and Firebase
  implementations — commits `2742c5a`, `f48de7e`, `e28391f`.

Indirectness: "reviewed and stable" is evidenced by the per-task Reviewer
approvals recorded in the task-board Completed table, not by a separate
freeze review — that review is item 6. PLAN.md Section B items are ticked;
Section D items (line 79+) are still unticked despite the implementation
evidence below (see Gaps).

### E2 — Mock adapter and online-only credential authentication meet conformance scenarios, including connectivity loss

- Mock adapter: `libs/console/data-access-mock/src/lib/repos/mock-phase00-auth.repo.ts`
  with isolated fake seeds and connectivity simulation — commit `f48de7e`.
- Conformance suite:
  `libs/console/data-access-mock/src/lib/repos/mock-phase00-auth.conformance.spec.ts`
  — **31 test cases** (`it(` count verified by inspection), recorded
  31/31 passing at `f48de7e`.
- Scenario coverage: [`CONFORMANCE.md`](./CONFORMANCE.md) §§1–5, including
  enumeration/rate-limiting (§1), lock/unlock/expiry/revocation (§2),
  cross-workspace denial (§3), onboarding/recovery/audit (§4), and
  idempotency/concurrency/stale/connectivity (§5).
- Online-only credential rule: mock uses fake seeded credentials only;
  production credential verification is Firebase Auth (live-verified under
  E3), with no offline production verifier in `functions/` or console code.

Indirectness: PLAN.md Section C items (lines 71–75) remain unticked in the
plan document. The mock/conformance evidence exists, but the owner should
reconcile the unticked Section C boxes against it at freeze time; this pack
does not tick them.

### E3 — Firebase adapter, security rules, MFA configuration, and trusted operations meet the same contract; platform ADMIN TOTP verified end to end on the dedicated non-production project

- Architecture and boundary design: [`FIREBASE-ARCHITECTURE.md`](./FIREBASE-ARCHITECTURE.md)
  — commit `3083f30`.
- Trusted operations: `functions/src/handlers.ts` (26 exported handlers in
  `functions/src/index.ts`) and `functions/src/trusted-boundary.ts`
  (D9 guard: `verifyIdToken(token, true)`, live account/membership
  resolution, TOTP gating, idempotency, redacted audit, rate limits) —
  commit `e28391f`, as amended by `4f22d4e` (sanitized diagnostics,
  framework-auth fallback normalization).
- Emulator trusted-operations suite: `functions.trusted-operations.e2e.ts`
  — **9 test cases** (bootstrap-once/race/secret, TOTP gating and
  5-attempt cooldown, cross-workspace/last-OWNER, support recovery,
  locked-session unlock failures, idempotent replay/stale conflicts,
  invitation lifecycle/audit redaction), recorded passing at `e28391f`
  via `pnpm test:functions` against `demo-phase00`.
- Firestore rules: `firestore.rules` + `firebase.json` — commit `ad2df93`;
  emulator rules suite `firestore.rules.e2e.ts` — **23 test cases**,
  recorded 23/23 at `ad2df93`.
- Non-production project configuration: `.firebaserc` alias `dev` →
  `posisu-dev`; [`FIREBASE-SETUP.md`](./FIREBASE-SETUP.md) and
  `dotka/developer-lessons.md` — commit `3220351`. Verified live state:
  Identity Platform, Email/Password enabled, `mfa.state = ENABLED`, TOTP
  provider `ENABLED` with `adjacentIntervals = 5`, SMS MFA absent.
- Live TOTP verification: harness `scripts/firebase-totp-e2e.mjs` and
  runbook [`FIREBASE-TOTP-E2E.md`](./FIREBASE-TOTP-E2E.md) — commits
  `712fe07` (harness), `4f22d4e` (live fixes), `f77129d` (cleanup lookup
  hardening). Two consecutive live reruns on `posisu-dev` passed:
  password-only ADMIN stopped at `MFA_PENDING`; real TOTP enrollment;
  challenge sign-in with `firebase.sign_in_second_factor = totp`;
  `enrollTotp`/`verifyTotpChallenge` and direct `establishSession`
  reached `AUTHENTICATED`/`ACTIVE`; automatic cleanup removed the
  disposable identity. Recorded in the runbook's live-outcome section;
  no credentials were recorded.

Indirectness: the live run exercises the TOTP/session paths only. The full
handler matrix (bootstrap, invitations, membership/transfer, recovery,
tenant queries) is evidenced by the emulator suite at `e28391f`, not live.
Rules were live-deployed, but the live harness seeds/reads via Admin
credentials, so rules enforcement evidence remains the emulator suite.
The emulator functions suite has **not** been rerun since the
`authenticate()` fallback change in `4f22d4e` (no Java executable in the
current environment) — see Gaps.

### E4 — No caller-controlled identity, tenant, role, grant, credential proof, or audit event can bypass trusted checks

- Trusted actor resolution (never caller-supplied IDs/roles):
  `resolveTrustedActor`/`authorizeAuthAction`/`authorizeAuthTenantQuery`
  in `libs/console/domain`, enforced by the D9 guard in
  `functions/src/trusted-boundary.ts` — commits `2742c5a`, `8cb3b70`,
  `e28391f`.
- Strict callable inputs (no actor fields accepted; passwords/TOTP codes
  never received by callables — Firebase Auth client sign-in/reauth/TOTP
  is the credential verifier): handlers in `functions/src/handlers.ts`.
- Caller-spoofing, cross-workspace, last-OWNER, self-approval, stale-state,
  replay, and expiry denials: emulator suites above (9 trusted-operation
  cases; 31 mock conformance cases; 23 rules cases) and the live
  password-only denial under E3.
- Audit integrity: transactional redacted `authAuditEvents` writes in
  `functions/src/trusted-boundary.ts` (`RecordAuthAuditInputSchema` +
  `redactAuthAuditMetadata`), asserted secret-free in the emulator suite.

Remaining surface is covered by the same suites; there is no separate
penetration-test evidence (see Gaps).

### E5 — Backend errors provide stable, safe UI outcomes without leaking account existence or secret material

- Typed domain failures: `AuthOperationResult`/result unions with stable
  error codes in `libs/console/domain`; handlers return these (or
  `FAILED` with mapped codes) instead of raw provider errors —
  commits `2742c5a`, `e28391f`, `4f22d4e`.
- Anti-enumeration and redaction: bootstrap/reset flows and audit
  redaction covered by `POLICY.md`, `CONFORMANCE.md` §1, and the emulator
  trusted-operations suite (audit queries asserted free of passwords,
  invitation tokens, and TOTP material).
- Credential proof handling: passwords/TOTP codes are verified by
  Firebase Auth client-side and never sent to or stored by callables —
  `functions/src/handlers.ts` session/TOTP section; sanitized failure
  logging in `functions/src/trusted-boundary.ts`.

Indirectness: there is no frontend yet (blocked by item 6), so "stable UI
outcomes" are evidenced only at contract level — stable error codes and
result shapes a UI can map — not by any rendered UI state. Secret leakage
is evidenced by suite assertions and code inspection, not by a dedicated
secret-scanning run.

## Open gaps (explicit)

1. **Emulator functions suite stale vs `authenticate()` fallback.**
   `functions.trusted-operations.e2e.ts` (9 cases) last recorded passing
   at `e28391f`; the framework-auth fallback normalization in `4f22d4e`
   has not been regression-run against it (no Java executable available
   for the emulator in the current environment). Rerun with Java 25
   before relying on it at freeze.
2. **Artifact cleanup policy not created.** `firebase deploy` exits 1 on
   the missing cleanup policy in `us-central1` (warning only; functions
   and rules are deployed). Creating it needs separate explicit
   developer approval; unchanged by design.
3. **Stale committed checklist.** The checklist committed in `f77129d`
   still records the prior branch (`phase-00/firebase-totp-live-verification`,
   Round 2) as `CHANGES_REQUESTED` on the pre-existing functions-lint
   finding that `f77129d` itself fixes. The Reviewer should record the
   current branch/round/status on the next review.
4. **PLAN.md checkbox lag.** Sections C and D remain unticked (lines 71–92)
   despite the implementation evidence above, and Section E is unticked.
   This pack ticks nothing; reconciling the plan's ticks is part of the
   owner's freeze decision (item 6), not this documentation task.
5. **Deployed revision predates `f77129d` source.** The live-verified
   deployment (revision 00002) contains the `4f22d4e` functions code;
   `f77129d` afterwards changed only lint-level source (dead helper,
   useless initializer) with no intended behavior change, but that source
   has not been redeployed. Next approved deploy picks it up; until then
   deployed ≠ HEAD for `functions/src`.
6. **Partial live coverage.** Live evidence covers config assertion,
   password-only denial, TOTP enrollment/challenge/claim, session
   establishment, and cleanup. Bootstrap, invitations, membership and
   transfer operations, support recovery, password reset/change, and the
   tenant queries are emulator-evidenced only (E3 indirectness).
7. **Rules evidence is emulator-only.** The live harness uses Admin
   credentials (which bypass rules by design); rules correctness rests
   on the 23-case emulator suite at `ad2df93`.
8. **No UI-outcome evidence.** Per E5 indirectness: no frontend exists
   until freeze, so error-to-UI mapping is contract-level only.
9. **Runtime IAM is load-bearing and recently granted.** The functions'
   service account holds `roles/datastore.user` +
   `roles/firebaseauth.admin` (plus `cloudbuild.builds.builder`), and
   callable services hold public `roles/run.invoker` — token
   verification remains inside the functions. Recorded in the task-board
   Completed entry for `4f22d4e`; the owner should confirm this is the
   intended steady-state posture before freeze.
10. **No dedicated secret-scanning or penetration-test pass** is cited;
    secret-absence evidence is suite assertions (audit redaction),
    inspection, and the no-secrets rule applied to every commit above.

## Evidence index

| Area                                              | Primary files                                                                                           | Commits                                     |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| Policy & threat model                             | `docs/roadmap/00-Auth/POLICY.md`, `CONTRACT.md`                                                         | `216c665`                                   |
| Domain schemas & contracts                        | `libs/console/domain/src`, `CONFORMANCE.md`                                                             | `0aa9378`, `2742c5a`, `8cb3b70`             |
| Mock adapter & conformance (31 cases)             | `libs/console/data-access-mock/.../mock-phase00-auth.repo.ts`, `...conformance.spec.ts`                 | `f48de7e`                                   |
| Firebase architecture                             | `docs/roadmap/00-Auth/FIREBASE-ARCHITECTURE.md`                                                         | `3083f30`                                   |
| Firestore rules (23 emulator cases)               | `firestore.rules`, `firebase.json`, `firestore.rules.e2e.ts`                                            | `ad2df93`                                   |
| Trusted functions (9 emulator cases, 26 handlers) | `functions/src/handlers.ts`, `functions/src/trusted-boundary.ts`, `functions.trusted-operations.e2e.ts` | `e28391f`, `4f22d4e`, `f77129d` (lint only) |
| Dev project config                                | `.firebaserc`, `docs/roadmap/00-Auth/FIREBASE-SETUP.md`, `dotka/developer-lessons.md`                   | `3220351`                                   |
| Live TOTP verification                            | `scripts/firebase-totp-e2e.mjs`, `docs/roadmap/00-Auth/FIREBASE-TOTP-E2E.md`                            | `712fe07`, `4f22d4e`, `f77129d`             |

## Non-claims

This document does not tick any PLAN.md item, does not freeze any contract,
and does not approve the backend for frontend work. Freezing remains
Section E item 6: the project owner's review and decision.
