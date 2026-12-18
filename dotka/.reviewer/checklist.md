# Review Checklist

> Written by the Reviewer or the developer.

**Branch:** `phase-00/firebase-auth-architecture`
**Base:** `phase-00/mock-auth-adapter` (`f48de7e`)
**Reviewed round:** 2
**Status:** `APPROVED`

## Checks

- [x] Review scope — reviewed `docs/roadmap/00-Auth/FIREBASE-ARCHITECTURE.md` against the active task's acceptance criteria and `CONTRACT.md`, `POLICY.md`, `CONFORMANCE.md`, `PLAN.md`, and `Phase00AuthRepo`/domain models; no application or test changes; the doc is Orchestrator-owned and was not edited by the reviewer.
- [x] Coverage — all in-scope D items are addressed: D1–D3 (identity/MFA/non-prod project), D4 (trusted verification/abuse/revocation), D5/D10 (Firestore layout/custom claims), D6 (rules/query constraints), D7–D9 (callables, bootstrap, Admin SDK authorization), and D12 (observability/secrets/backup/environment). D11 is out of scope per the task board.
- [x] Contract alignment — no contradictions with `CONTRACT.md`, `POLICY.md`, or `Phase00AuthRepo`: all round-1 findings resolved (support-recovery approver distinctness, bootstrap operator path, 5-failed-unlock scope, missing TOTP operations).
- [x] Field-name alignment — Firestore names `platformAdmin`, `transfersAllowed`, and `totpStatus` now match the domain/mock model; no divergent names remain.
- [x] Formatting — `oxfmt --check` passes on `FIREBASE-ARCHITECTURE.md`; referenced docs exist and `AUTH_AUDIT_RETENTION_MIN_DAYS` is 365.
- [x] Acceptance — high-level coverage is complete (native email/password + 6-char policy, ADMIN TOTP MFA, dedicated non-prod project, online-only verification, rate/revocation handling, Firestore layout, claims vs. live checks, rules/query matrix, callable/Admin SDK authorization, one-time bootstrap, observability/secrets/backup/environment separation), and the approved doc contains no open findings.

## Findings (all resolved)

1. **Resolved — support-recovery approver distinctness.** `FIREBASE-ARCHITECTURE.md:91` now requires `approverUid !== actorUid && approverUid !== targetUid` with a different active platform `ADMIN`, matching `POLICY.md` §7/§11, `CONTRACT.md:32`, and the domain schema/evaluator.
2. **Resolved — bootstrap operator path vs. blanket ID-token rule.** `FIREBASE-ARCHITECTURE.md:87` specifies a dedicated operator principal / Secret Manager-protected IAM check with no user ID token, and line 96 limits the ID-token + `checkRevoked` rule to user-facing handlers while carving out `bootstrapFirstAdmin`.
3. **Resolved — 5 failed unlock attempts.** `FIREBASE-ARCHITECTURE.md:37-38,89` now revoke/terminate only the locked session on the 5th unlock failure and reserve `revokeRefreshTokens(uid)`/account-wide updates for suspension, disablement, membership revocation, password reset/change, and explicit `revokeAccountAccess`, matching `POLICY.md` §6.
4. **Resolved — TOTP enrollment/challenge operations.** `FIREBASE-ARCHITECTURE.md:88` adds a `TOTP MFA (ADMIN)` row for `enrollTotp`/`verifyTotpChallenge` with the 5-attempt limit, 5th-failure termination/cooldown, `totpStatus`/`platformAdmin` provisioning, session revalidation, and stale-challenge revocation.
5. **Resolved — Firestore field names.** `FIREBASE-ARCHITECTURE.md:50,51,62,99` now use `platformAdmin`, `transfersAllowed`, and `totpStatus`, matching the domain/mock model.
6. **Resolved — formatting.** `oxfmt --check` passes on the doc; table alignment and the Admin SDK list spacing are fixed.

No other open findings.

## Suggestions (non-blocking, not fixed)

- Update the `FIREBASE-ARCHITECTURE.md` status line from "Draft for review" to an approved/implemented status when committing (author/Orchestrator).
- Update `dotka/.programmer/update-summary.md` from Round 1 / "None yet" to Round 2 with the doc fixes (Programmer).
