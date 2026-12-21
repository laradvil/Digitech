# Review Checklist

> Written by the Reviewer or the developer.

**Branch:** `phase-00/frontend-auth-verify-f3`
**Base:** `phase-00/frontend-auth-verify-f2` (`f4338a1`, approved)
**Reviewed round:** 2
**Status:** `APPROVED`

## Checks

- [x] Re-ran the verification matrix via `pnpm verify`: 4/4 steps passed. Typecheck pass (the Round 1 `TS2339` in the late-resurrection guards is fixed), lint pass, build pass (42/42 app tasks incl. `@app/console`), Vitest 236/236 pass across 29 files. The new boundary tests (helper spec 4, sign-out/back-nav 1, idle/unavailable late-resurrect-after-sign-out 2) and the F2 late-result/single-flight tests all pass.
- [x] Reviewed the Round 2 diff: the typecheck fix narrows the current session before comparing — `const current = this.store.session(); if (!current || current.status === 'UNAUTHENTICATED' || current.id !== session.id/sessionId) return;` — so the guard still drops late results when the session is gone, UNAUTHENTICATED, or has a different id, and `tsc` passes. The sign-out helper/topbar/lockscreen/late-guard changes from Round 1 are intact; no other app changes.
- [x] Contract Compliance note present and matches. The helper clears both contexts (boundary signOut best-effort, then store.clear removing identity/email/lock reason/persisted id); the late guards prevent resurrection; the narrowing is type-safe and behavior-preserving.
- [x] Acceptance coverage verified by the 236/236 specs: sign-out clears identity/email/session/persisted id and lands on sign-in (helper + sign-out/back-nav specs); back navigation doesn't restore (store null/id removed + entry guard true; protected guards store-only per F1/F2); late scheduler/panel results can't resurrect after sign-out (new idle/unavailable tests); account-switch discard audited (orders canDeactivate existing; no silent discard; no Phase 00 in-place switcher); F2 cancellation/single-flight still green. 236/236.
- [x] Transience/no secrets: no secrets/landing changes.

## Findings

Round 2 has no open findings.

Round 1 Finding 1 (typecheck `TS2339` in the late-resurrection guards) is fixed and verified: the guards now narrow the current session (`!current`, `UNAUTHENTICATED`, or id mismatch → drop) before comparing, `tsc` passes, and the new late-resurrect-after-sign-out tests pass. The sign-out/account-switch audit and the F2 cancellation/single-flight behavior hold. No other open findings.

## Suggestions / scope notes (non-blocking)

- Account switching: there is no Phase 00 in-place switcher; the orders new-order `canDeactivate` requires an explicit discard confirmation, and the legacy `selectWorkspace` has no draft. If a Phase 00 switcher is added later, require an explicit discard decision. Non-blocking scope note.
- Residual: legacy console sign-out is preserved; `AuthSessionStore.clear()` doesn't clear legacy `AuthRepo` (callers clear it); when both contexts exist, topbar/lockscreen clear both. Non-blocking scope note.