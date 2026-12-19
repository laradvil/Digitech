# Review Checklist

> Written by the Reviewer or the developer.

**Branch:** `phase-00/firebase-totp-e2e`
**Base:** `phase-00/firebase-dev-project-config` (`3220351`)
**Reviewed round:** 2
**Status:** `APPROVED`

## Checks

- [x] Review scope — reviewed Round 2 working tree: Round 1 changes plus fixes for findings 1–4 (`scripts/firebase-totp-e2e.mjs` only; task board/update summary/checklist updates). `firebase.json`, emulator scripts/ports, `.firebaserc`, app code, and `apps/landing`/`libs/landing/**` unchanged; `package.json` only adds `verify:totp-e2e`. Config task committed as `3220351`.
- [x] Dry-run — missing/invalid gates (no env, missing apiKey, wrong target `posisu-prod`) exit 1 to stderr with "would fail closed" and no network/mutations; gates set exit 0 and print the plan. Live harness run not executed (developer-gated Phase 0).
- [x] Findings 1–4 resolved — dry-run exit code fixed (`process.exitCode = 1`, stderr); `oxfmt --check` clean on the script/runbook/setup/package.json; `eslint` clean (no-unsafe-finally removed by the primaryError/cleanupError restructure); `adminFetch` sends `X-Goog-User-Project: TARGET_PROJECT_ID` (line 153), matching the runbook curl.
- [x] Harness flow inspection — gates, live config assertion before mutation, seed shape matches `bootstrapFirstAdmin`/`toAccountDoc`, callable inputs match handlers (`establishSession {}`, `enrollTotp {sessionId,idempotencyKey}`, `verifyTotpChallenge {sessionId}`), TOTP claim assertion, cleanup deletes `authSessions` by `uid`/`accounts/{uid}`/Auth user; no secrets committed/printed.
- [x] Runbook accuracy — prerequisites, Phase 0 approval gate, read-only target checks, staged deploy/harness/cleanup, sanitized expected output, troubleshooting, out-of-scope; cross-link resolves; no live run claimed.
- [x] Emulator/config boundary — `package.json` `test:rules`/`test:functions` still target `demo-phase00`; `firebase.json` unchanged (9099/8080/5001, `singleProjectMode`); `.firebaserc` still `dev` → `posisu-dev`, no default/credentials; no deploy/identity creation/Identity Platform mutation performed.
- [x] Build/typecheck — `pnpm --filter @console/functions run build` exits 0 (`tsc --noEmit` + esbuild, 909.8 kB). Harness is plain `.mjs` not in any TS project; standalone `--checkJs` reports only missing `@types/node`/implicit-any noise from untyped JS, not a project build failure.
- [x] Formatting/lint — `oxfmt --check` clean on all changed files; `eslint scripts/firebase-totp-e2e.mjs` exits 0.
- [x] Acceptance — harness/runbook prepared; no deploy/mutation; no production identifiers/secrets/landing files; live execution remains gated on developer approval and is out of scope for this Round 2 re-review per developer instruction.

## Findings

All resolved:

1. **Resolved — dry-run exit code.** `--dry-run` with missing/invalid env now logs to stderr and sets exit code 1; verified with no env, missing apiKey, and wrong target (all exit 1, no network/mutations), and with gates set (exit 0, plan printed).
2. **Resolved — formatting.** `pnpm exec oxfmt scripts/firebase-totp-e2e.mjs` applied; `oxfmt --check` clean on all changed files.
3. **Resolved — lint/cleanup.** Removed the `throw` inside `finally`: `primaryError`/`cleanupError` are captured and rethrown after cleanup; `eslint` exits 0 and the cleanup path preserves the primary failure or reports cleanup failure with exit 1.
4. **Resolved — project header.** `adminFetch` now sends `X-Goog-User-Project: TARGET_PROJECT_ID` on every admin REST call, matching `FIREBASE-TOTP-E2E.md:87-90`.

No other open findings.

## Suggestions (non-blocking, not fixed)

- If the harness should be type-checked in CI, add a dedicated tsconfig/include with `@types/node` and JSDoc/annotations; the standalone `--checkJs` noise is from untyped JS, not a project build failure.
- Consider asserting SMS MFA absence (`mfa.enabledProviders` not containing `PHONE_SMS`) in `assertProjectConfig` to match the runbook's expected config; not required for the TOTP acceptance criteria.
- Live TOTP execution remains gated on developer approval (Phase 0). After approval, run `pnpm run verify:totp-e2e` and, if requested, re-review the sanitized results; this is outside the Round 2 scope.
