# Review Checklist

> Written by the Reviewer or the developer.

**Branch:** `phase-00/frontend-auth-verify-f5`
**Base:** `phase-00/frontend-auth-verify-f4` (`b393d9b`, approved)
**Reviewed round:** 1
**Status:** `APPROVED`

## Checks

- [x] Re-ran the verification matrix via `pnpm verify`: 4/4 steps passed. Typecheck pass, lint pass, build pass (42/42 app tasks incl. `@app/console`), Vitest 246/246 pass across 31 files. The programmer recorded the 26-row scenario matrix and made no application-code changes; I verified the matrix against the actual tests. The named scenarios are explicitly covered: SESS-01 retained email (`lock-overlay.page.spec` "exposes the retained email"), SESS-03 wrong unlock/offline-not-counting (`"stays locked for wrong passwords and escalates on the fifth"`, `"does not count offline SERVICE_UNAVAILABLE attempts toward escalation"`, `"shows the unavailable outcome offline and stays locked"`), SESS-06 sign-out (`sign-out-phase00-session.spec`, `sign-out-back-nav.spec`, lock `signOut`/single-flight/late-result tests), NET-01 offline sign-in/unlock denial (`sign-in.page.spec` "blocks retry after SERVICE_UNAVAILABLE", lock offline tests), SESS-05 stale/revoked (denied panel/lock/idle/password/bootstrap transitions + `mock-phase00-auth.sess05.spec.ts`), and boundary outcomes pinned by `mock-phase00-auth.conformance.spec.ts` (AUTH-01..NET-02). AUTHZ-03..06/CONC-02/04/REC-02/AUD-01/member-management are recorded justified gaps (no Phase 00 screen defined in FRONTEND-SCREENS §3); the generic denied rendering covers the typed-code cases.
- [x] Contract Compliance note present and matches. No application-code changes were needed; the matrix is accurate; no unimplemented or incorrect UI state was found in the implemented screens.
- [x] Acceptance coverage: every documented UI state maps to a contract scenario and a passing test, or a recorded justified gap; the named scenarios are explicitly verified; gaps are fixed or documented as out of Phase 00 scope; matrix notes are recorded. 246/246.
- [x] Transience/no secrets: no secrets/landing changes.

## Findings

Round 1 has no open findings.

The scenario matrix is accurate and every row maps to a passing frontend or boundary/mock conformance test, or a recorded justified gap (no Phase 00 screen). The named scenarios (wrong unlock password, identity/email retention while locked, logout clearing identity, stale/revoked sessions, offline sign-in/unlock denial) are explicitly verified by existing specs, and the boundary outcomes are pinned by the mock conformance specs. No application-code changes were needed. No other open findings.

## Suggestions / scope notes (non-blocking)

- If Phase 00 screens for REC-02/AUD-01/CONC-02/CONC-04/member-management are added later, add matrix rows and tests; the generic denied rendering covers the typed-code cases that exist. Non-blocking scope note.