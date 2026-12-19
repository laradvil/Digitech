# Task Board

> Written by the Orchestrator.
> **Scope exclusion:** `apps/landing` and `libs/landing/**` are excluded from current Phase 00 scope (to be done later).

## Active Task

**Branch:** `phase-00/roadmap-tick-reconciliation`
**Base:** `phase-00/backend-freeze-evidence` (`94c6019`)
**Roadmap reference:** [Phase 00 — Auth, Sections C, D, and E](../../docs/roadmap/00-Auth/PLAN.md#c-mock-and-connectivity-loss-behavior)
**Tests:** not required (documentation task; Reviewer verifies each tick against `BACKEND-FREEZE.md` evidence)
**Authorization:** Documentation-only. **Freeze decision (Section E item 6): APPROVED by the project owner on 2026-12-19, with the documented gaps in `BACKEND-FREEZE.md` accepted as waivers.** No code, cloud operation, deploy, emulator/live rerun, IAM/invoker, Identity Platform, or artifact cleanup-policy change is approved by this decision. PLAN ticks recorded on this stacked branch take effect only when the developer merges the stack to `main`; do not claim merged/frozen-in-main until then.
**Status:** Ready for Programmer — previous task confirmed committed (`94c6019`, Round 1 `APPROVED`, clean tree at handoff); owner freeze decision recorded above.

### Goal
Reconcile the stale PLAN.md checkboxes (Sections C/D/E show 0 ticked despite implemented, evidenced work) now that the owner has approved the freeze.

### Scope
- Update only `docs/roadmap/00-Auth/PLAN.md` checkboxes in Sections C, D, and E: tick an item only where `BACKEND-FREEZE.md` cites concrete implemented evidence; leave any item without sufficient evidence unticked and note why in the summary.
- Do not tick Section F (frontend) items. Do not change code/configuration, cloud state, or the evidence pack's gap list. Keep `apps/landing` and `libs/landing/**` excluded; no secrets.

### Acceptance criteria
- Every newly ticked C/D/E item traces to `BACKEND-FREEZE.md` evidence (file/commit/suite/live outcome); unticked items are explicitly called out in the Programmer summary.
- No Section F ticks, no code/config/cloud changes.
- Reviewer verifies tick-by-tick against the evidence pack, approves, and Programmer commits. Developer merges the stack to `main` to make ticks effective.

### Pre-frontend gate (developer reminder, 2026-12-19)

Frontend Auth integration must **not** start until cleanup is complete and the backend freeze (Section E item 6) is approved by the project owner. Open cleanup items at this reminder:

- Backend-freeze evidence pack reviewed/approved and committed (`94c6019`); Section E item 6 **approved by project owner 2026-12-19 with documented gaps as waivers** (ticks effective on merge to `main`).
- Checklist corrected for `phase-00/totp-harness-cleanup-hardening` Round 1 — done in the `94c6019` review.
- Emulator functions suite rerun with a Java executable available, regression-testing the `authenticate()` fallback (currently blocked: `/usr/lib/jvm/*/bin/java` absent). Waived for freeze; still a pre-frontend cleanup item.
- Artifact cleanup-policy decision made under separate developer approval (currently unchanged; deploy exits 1 on that warning only). Waived for freeze; still a pre-frontend cleanup item.
- Task branches merged to `main` by the developer (currently 5 commits ahead of `main` at `94c6019`, plus this task's uncommitted board edit).

## Completed

| Branch | Summary |
| --- | --- |
| `phase-00/backend-freeze-evidence` | Added `BACKEND-FREEZE.md` evidence pack mapping Section E items 1–5 to files/commits/suites (mock 31, rules 23, trusted-operations 9, 26 handlers, live TOTP pass) with explicit gap list; Round 1 `APPROVED`; commit `94c6019`. Project owner approved the Section E item 6 freeze on 2026-12-19 with documented gaps as waivers (recorded on the active task). |
| `phase-00/totp-harness-cleanup-hardening` | Hardened harness cleanup `accounts:lookup` verdict (pass only on 404 or 200-with-empty/absent `users`; fail sanitized on any other status/malformed body) and, per developer instruction, fixed the pre-existing functions Nx lint failures (exclude `functions/lib/**`, add `functions/project.json` tags, remove useless/unused code); commit `f77129d`. Checklist committed in that commit is stale for this branch (records prior branch `CHANGES_REQUESTED` on the lint finding this commit fixes) — see Active Task status. |
| `phase-00/firebase-totp-live-verification` | Verified live TOTP flow against the trusted boundary on `posisu-dev` (Round 2, `APPROVED`); commit `4f22d4e`. Supersedes the first-run Blocked/HTTP 401 status: password-only `MFA_PENDING`, real TOTP enrollment/challenge with second-factor claim, `enrollTotp`/`verifyTotpChallenge`/`establishSession` ACTIVE, automatic cleanup confirmed. **IAM note:** under the developer's fix/redeploy instruction the functions' service account (default Compute SA) holds `roles/cloudbuild.builds.builder` + `roles/datastore.user` + `roles/firebaseauth.admin`, and the callable services (`establishsession`, `enrolltotp`, `verifytotpchallenge`, `consumeinvitation`, `listinvitations`, `readsession`, `updateworkspacetransferpermission`) hold public `roles/run.invoker` (`allUsers`) — token verification remains inside the functions. Artifact cleanup policy intentionally unchanged (separate developer approval). |
| `phase-00/firebase-totp-e2e` | Added an opt-in, fail-closed Identity Platform TOTP verification harness and gated `posisu-dev` runbook; commit `712fe07`. Live verification remains pending developer approval. |
| `phase-00/firebase-dev-project-config` | Added the `posisu-dev` development project alias and Phase 00 Firebase setup/Fish-shell handoff documentation; commit `3220351`. |
| `phase-00/firebase-cloud-functions` | Implemented and reviewed the trusted Cloud Functions boundary, Admin SDK authorization, bootstrap, session/onboarding/recovery handlers, and emulator-backed trusted-operation coverage; commit `e28391f`. |
| `phase-00/auth-policy` | Documented Phase 00 Auth policy and threat model (`docs/roadmap/00-Auth/POLICY.md`), commit `216c665`. |
| `phase-00/auth-domain-schemas` | Added Phase 00 provider-neutral auth domain Zod schemas & inferred types in `libs/console/domain`, commit `0aa9378`. |
| `phase-00/nx-sync-and-tests` | Resolved Nx TS sync drift and Vitest config/full-suite failures (`dist/**` and unused `popover/**` excluded), commit `d13b988`. |
| `phase-00/auth-repo-contracts` | Added Phase 00 `Phase00AuthRepo`, operation/idempotency schemas, and `auth-authorization` evaluator, commit `2742c5a`. |
| `phase-00/auth-audit-query-conformance` | Added Phase 00 audit coverage/redaction/retention, tenant-safe query contracts, clock/expiry evaluators, and `CONFORMANCE.md`, commit `8cb3b70`. |
| `phase-00/mock-auth-adapter` | Implemented `MockPhase00AuthRepo`, isolated fake seeds, connectivity simulation, and 31/31 conformance tests, commit `f48de7e`. |
| `phase-00/firebase-auth-architecture` | Documented Phase 00 Firebase Auth, Firestore, Rules, Cloud Functions, and operational architecture (`FIREBASE-ARCHITECTURE.md`), commit `3083f30`. |
| `phase-00/firestore-rules` | Added `firebase.json`, `firestore.rules`, and 23/23 emulator-backed Firestore rules tests, commit `ad2df93`. |
