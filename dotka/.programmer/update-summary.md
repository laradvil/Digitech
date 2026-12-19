# Programmer's Update Summary

## Instructions

> This section is `READONLY`. Only the developer may update it.

- Record your work under **Recent Changes Summary**.
- The summary covers the whole current task. Add review fixes without discarding earlier work.
- Replace it only when you start a new task.

## Recent Changes Summary

**Branch:** `phase-00/frontend-auth-state-machine`
**Round:** 2

### Contract Compliance

- Reuse order: derive the document strictly from the frozen sources (`POLICY.md`, phase `CONTRACT.md`, `FIREBASE-ARCHITECTURE.md`, `CONFORMANCE.md`, and the Phase 00 domain schemas/repository contracts) and the Section F checklist; no new behavior, no frontend code, no provider mechanism in frontend-facing sections, and no change to the frozen backend boundary. `apps/landing`/`libs/landing/**` excluded; no secrets.
- Tailwind CSS v4 remains the primary styling method; this documentation-only task adds one Markdown specification and a README index line — no UI, utilities, custom CSS, or code (accessibility/density appear only as constraints on states, not visual design).

### Changes

- Added `docs/roadmap/00-Auth/FRONTEND-STATE-MACHINE.md` (210 lines) plus its `docs/roadmap/README.md` index entry: source register; route model (expiry/revocation decided at the trusted boundary, client sees only the transient `SESSION_EXPIRED`/`SESSION_REVOKED` outcome of `readSession`/`refreshSession`/a failed protected operation before navigating to `sign-in`); account-status → sign-in outcome table; the session state machine; per-screen UI state matrices for all ten Section F item 2 families (sign-in, ADMIN TOTP challenge/enrollment/recovery, activation, bootstrap, recovery, lock/unlock, session-expired, suspended/revoked, offline, rate-limited, unavailable-service); carried-forward invariants (online-only verification, no local success inference, identity retention while locked, sign-out clearing identity, 15-minute auto-lock, 12-hour cap); Section F sequencing and non-claims.
- Round 2 fixes (verified by the Reviewer, checklist APPROVED): the `DELETED` row now cites `POLICY.md §5.1` and `FIREBASE-ARCHITECTURE.md §6` instead of §11; the §2 route note distinguishes trusted-boundary expiry/revocation from the client's transient outcome; `FIREBASE-ARCHITECTURE.md` was added to the source register; §5.3 scopes the workspace `PENDING` → `ACTIVE` transition to the `INITIAL_WORKSPACE_OWNER` invitation.
- No Section F tick: the PLAN.md item 1 tick happens only after the developer merges this branch to `main`.

### Notes for Reviewer

- Documentation-only per the task authorization: no suites, cloud operations, or config changes in this round. Please confirm the Round 2 checklist still matches the tree and that the board's final edits (base line now `main`/`cf9fc3f`, merge confirmation) are folded into the amended commit; the artifact cleanup-policy decision remains an open pre-frontend integration item (not blocking this documentation task).
