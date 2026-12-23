# Review Checklist

> Written by the Reviewer or the developer.

**Branch:** `phase-00/frontend-auth-production-adapter`
**Base:** `main` (after the Phase 00 sign-off)
**Reviewed round:** 4
**Status:** `APPROVED`

## Checks

- [x] Verification matrix `pnpm verify`: 4/4 steps passed. Typecheck ✔, lint ✔, build ✔, Vitest **271/271 across 36 files**.
- [x] Adapter project: `nx run-many -t typecheck,build --projects=@console/data-access-firebase` = 6/6 succeeded (the round 3 `TS2339` is fixed by handling the `FAILED` branch before reading `session.id`).
- [x] `nx run @console/shell:lint` = 1/1 succeeded (module-boundary tag fix holds).
- [x] Feature-page revert verified: `admin-mfa-pending.page.ts/html` are unmodified relative to the base, and the two enrollment i18n keys are gone.
- [x] Contract Compliance note present and matches the changes.
- [x] Acceptance criteria: adapter provided for the firebase configuration, dev default stays mock, Firebase SDK confined to the adapter lib, typed failures map to the domain error codes, feature components/guards/stores unchanged.
- [x] Reviewer adapter spec 5/5 passes within the suite (failsafe without config, input validation, config token, SDK confinement).
- [x] No secrets committed.

## Findings

Rounds 1-3 findings, all verified fixed:

1. [x] Typecheck/build of the adapter: passes.
2. [x] `functions/` error-code matching: `functionsCode()` strips the prefix.
3. [x] ADMIN TOTP: MFA-required sign-in now resolves a routing `MFA_PENDING` state; `verifyTotpChallenge` completes the second factor through the resolver, establishes the real boundary session and verifies against it. Enrollment secret display was reverted with the feature-page change (see scope note).
4. [x] Shell module boundary: adapter tagged `type:data-access`; shell lint passes.

Round 4 has no open findings.

## Suggestions / scope notes (non-blocking)

- Enrollment secret display is not wired anywhere now that the feature-page change was reverted: `beginTotpEnrollment()` exists as a documented adapter-only extension but has no consumer, so an unenrolled ADMIN cannot see a secret to enroll with. This needs a separate approved scope (feature page change), as noted in the Round 4 summary.
- The routing-only `MFA_PENDING` placeholder uses the email as `userId` and a synthetic `pending-mfa-<timestamp>` id that `AuthSessionStore` persists; on reload, bootstrap revalidates that fake id. Prefer the resolver hint's real uid and a non-persisted routing state.
- No test yet covers the MFA-required -> `MFA_PENDING` routing, `beginTotpEnrollment`, or the `functions/` prefix mapping through the repo; mocking `firebase/auth`/`firebase/functions` would pin them.
- `shell.config.ts` statically imports the Firebase adapter, so the Firebase SDK is also in the development bundle; a lazy/dev-gated registration would avoid that.
