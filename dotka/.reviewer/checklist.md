# Review Checklist

> Written by the Reviewer or the developer.

**Branch:** `phase-00/frontend-auth-activation-param-mapping`
**Base:** `main` (`bf38d83`)
**Reviewed round:** 1
**Status:** `APPROVED`

## Checks

- [x] Verification matrix `pnpm verify --no-build`: 3/3 steps passed. Typecheck ✔, lint ✔, Vitest 266/266 across 35 files. (No app-composition or markup change, so the build step was skipped for this quick review; the activation change is typechecked and linted.)
- [x] Contract Compliance note present and matches: pre-validation reuses the domain `AuthEmailAddressSchema`, the boundary `RepoError('VALIDATION')` maps to the existing terminal invalid state, transport/abort keep their existing mappings, no new abstractions.
- [x] Acceptance criteria: malformed `email` param renders the generic invalid/expired `EmptyState` with no form and no unavailable badge (pre-validated, nothing submitted); thrown `RepoError('VALIDATION')` sets the terminal invalid state with no failure/retry; a thrown transport error still yields `SERVICE_UNAVAILABLE`; aborts still yield timed-out; the valid-link success path is unchanged (existing spec).
- [x] Tests added by the Reviewer in `activation.page.spec.ts` (15/15 in the folder): malformed bound email param, thrown boundary VALIDATION vs thrown transport error. The existing specs cover the returned `SERVICE_UNAVAILABLE` outcome, timeout and terminal proof failures.
- [x] No secrets; no `apps/landing` or `libs/landing/**` changes.

## Findings

Round 1 has no open findings.

## Suggestions / scope notes (non-blocking)

- Uncommitted `package.json`/`pnpm-lock.yaml` add `@firebase/app@0.16.8` as a dev dependency; it is unrelated to this activation change and not mentioned in the summary (the task also says no Firebase SDK). Please confirm whether it belongs or remove it before committing.
- `firestore-debug.log` is a tracked generated emulator log and is modified in the working tree; it should probably not be committed.
