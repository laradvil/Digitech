# Review Checklist

> Written by the Reviewer or the developer.

**Branch:** `phase-00/frontend-auth-state-machine`
**Base:** `phase-00/emulator-functions-rerun` (`cf9fc3f`)
**Reviewed round:** 2
**Status:** `APPROVED`

## Checks

- [x] Round 1 carried forward — the Round 1 review (`CHANGES_REQUESTED`) audited the new `FRONTEND-STATE-MACHINE.md` and the `README.md` index entry against `POLICY.md`, phase `CONTRACT.md`, `CONFORMANCE.md`, `FIREBASE-ARCHITECTURE.md`, the domain schemas, and `phase00-auth.repo.ts`; the source register, constants, operations, route guards, §4 transitions, Section F item 2 families, §6 invariants, and §7/§8 non-claims passed; two findings were raised.
- [x] Finding 1 fixed — the §3 `DELETED` row (line 67) now cites `POLICY.md §5.1 DELETED row` and `FIREBASE-ARCHITECTURE.md §6`; both contain the audit-retention statement and §11 is no longer cited for it.
- [x] Finding 2 fixed — the §2 route-model note (line 52) now says expiry/revocation are decided at the trusted boundary, the client receives `EXPIRED`/`REVOKED` only as the transient outcome of `readSession`/`refreshSession`/a failed protected operation, surfaces `SESSION_EXPIRED`/`SESSION_REVOKED`, and navigates to `sign-in` holding no durable state beyond that outcome; consistent with §4 rows 103–104 and `SESS-04`/`SESS-05`.
- [x] Suggestion 1 adopted — `FIREBASE-ARCHITECTURE.md` was added to the source register (line 32) as trusted-boundary context and the §6 audit-retention/redaction reference for the `DELETED` mapping.
- [x] Suggestion 2 adopted — §5.3 (line 134) now clarifies that the initial workspace moves `PENDING` → `ACTIVE` on the `INITIAL_WORKSPACE_OWNER` invitation's activation, while member invitations activate account/membership but never a workspace; consistent with the mock's consumption logic (`WORKSPACE_ACTIVATED` only for `INITIAL_WORKSPACE_OWNER` when `PENDING`).
- [x] No regressions / diff scope — only the four expected edits (one new source-register row, reworded §2 note, reworded §3 row, expanded §5.3 outcome); the document is 210 lines; no code/config/cloud changes, landing untouched, no secrets, no Section F tick; the `README.md` index line remains accurate.
- [x] Non-claims — no Section F tick, no provider/Firebase mechanism on the frontend, no screen/component/code; merges and PLAN ticks remain gated by the developer.

## Findings

Round 1 findings 1–2 are verified fixed; Round 2 has no open findings. No other open findings.

## Suggestions (non-blocking, not fixed)

None outstanding; both Round 1 suggestions were adopted in Round 2.
