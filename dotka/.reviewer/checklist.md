# Review Checklist

> Written by the Reviewer or the developer.

**Branch:** `phase-00/firebase-totp-live-verification`
**Base:** `phase-00/firebase-totp-e2e` (`712fe07`)
**Reviewed round:** 2
**Status:** `CHANGES_REQUESTED`

## Checks

- [x] Review scope — reviewed Round 2 working tree: `functions/src/handlers.ts`/`trusted-boundary.ts` (sanitized diagnostics, framework-auth fallback), `scripts/firebase-totp-e2e.mjs` (v1 cleanup base/force/lookup, email verified, MFA error alias, next TOTP window), runbook live-outcome section, task board/summary. No unrelated changes; emulator config/scripts/app code/landing untouched; IAM/deployment changes per the developer's fix/redeploy instruction.
- [x] Re-verification (no live rerun) — inspection: functions changes are committed in `4f22d4e`; harness/runbook/task board/summary remain uncommitted; task board still Blocked/401. Dry-run: missing/invalid gates exit 1; gates set exit 0 plan. Harness eslint passes; `node --check` passes; oxfmt/build pass. Functions Nx lint fails on pre-existing/lib artifacts (`lib/**` no-var/no-empty-function, `handlers.ts:3` module-boundaries, `trusted-boundary.ts:342` no-useless-assignment, `handlers.ts:249` warning); the same errors exist at `712fe07`, and the Round 2 diff (`4f22d4e`) is lint-clean. No live rerun per instruction; the prior two reruns stand.
- [x] Live pass evidence — two consecutive fresh reruns with the API key/target/approval exited 0: config verified, password-only MFA_PENDING, real TOTP enrollment, challenge sign-in with `firebase.sign_in_second_factor=totp`, `enrollTotp`/`verifyTotpChallenge`/`establishSession` -> AUTHENTICATED/ACTIVE, cleanup removed the Auth user/Firestore docs, `[pass]`. Disposable identity/account/sessions removed; audit evidence retained.
- [x] Functions diff — sanitized diagnostics (`uid/found/status`; `verifyIdToken` code/message, no token material) and the framework-auth fallback normalization (`request.auth.token` + synthesized `uid`); build/typecheck exits 0; live harness exercises the critical functions. Emulator suite could not run (no `java` binary; JVM dirs lack executables) — suggestion to run with Java 25 if available.
- [x] Harness diff — v1 `/accounts:batchDelete` with `force:true` + `/accounts:lookup` deletion verification, email verified via `/accounts:update`, accepts `auth/multi-factor-auth-required`, waits for the next TOTP window; dry-run gates (missing/invalid exit 1; gates set exit 0 plan), `oxfmt`/`eslint`/`node --check` clean; live rerun pass/cleanup confirmed.
- [x] IAM grants — default Compute SA has `roles/cloudbuild.builds.builder`, `roles/datastore.user`, `roles/firebaseauth.admin` on posisu-dev (re-confirmed); `establishsession`, `enrolltotp`, `verifytotpchallenge`, `consumeinvitation`, `listinvitations`, `readsession`, `updateworkspacetransferpermission` all have `allUsers` `roles/run.invoker` (re-confirmed). Grants match the public callable/Admin SDK model; summary attributes them to the developer's fix/redeploy instruction. The task board Authorization line does not explicitly record IAM approval — suggestion to document.
- [x] Deploy/cleanup policy — functions+rules up to date (deploy skipped all functions); deploy exits 1 only on the missing artifact cleanup policy in us-central1; separate developer approval required; not changed.
- [x] Task board status — Status/Deployment outcome still Blocked/401 from the first run; runbook/summary record the Round 2 pass; suggestion to update the task board (orchestrator).

## Findings

Resolved:

1. **Resolved — establishSession INVALID_CREDENTIALS** — the function SA now has `roles/datastore.user` + `roles/firebaseauth.admin`, the callable invokers are intact, and the functions were redeployed; the live rerun passes end to end (exit 0, full sanitized flow).
2. **Resolved — cleanup 404 false negative** — the harness now uses the v1 `/accounts:batchDelete` with `force:true` and verifies deletion via `/accounts:lookup`; the live rerun reports clean removal and exits 0.
3. **Resolved — deploy/functions/harness diffs** — the functions build passes, the harness dry-run/lint/format checks pass, and the live harness exercises the fixed paths; the deploy cleanup-policy warning remains a separate item.

Open:

4. **Functions Nx lint failure (pre-existing/lib artifacts)** — `pnpm nx lint functions` fails on `functions/lib/**` build output (`no-var`/`no-empty-function`), `handlers.ts:3` `@nx/enforce-module-boundaries`, `trusted-boundary.ts:342` `no-useless-assignment`, and a `handlers.ts:249` unused warning; the same errors exist at `712fe07`, and the Round 2 diff (`4f22d4e`) is lint-clean. Expected: exclude `lib/` build output from lint and resolve/adjust the pre-existing source errors or project tags, then rerun `nx lint functions`; this is not a live regression and does not affect the approved live pass.

No other open findings.

## Suggestions (non-blocking, not fixed)

- Fix the functions Nx lint target/exclusions (exclude `lib/` build output; resolve or adjust the pre-existing source errors/tags) and rerun `nx lint functions` — pre-existing/lib artifacts, not a Round 2 regression.
- Run the emulator functions suite with Java 25 if a Java binary is available (the current environment's JVM dirs lack executables) to regression-test the `authenticate()` fallback; not required for the live acceptance.
- Harden the cleanup lookup: require HTTP 200 with empty/absent users (or 404 as not found) and fail on other non-OK responses, avoiding a false pass if the lookup errors.
- Update the task board Status/Deployment outcome to the Round 2 pass and the separate cleanup-policy item (orchestrator); the functions changes are committed in `4f22d4e`, while harness/runbook/task board/summary remain uncommitted, so the Programmer should commit those after the lint fix.
- Record the IAM approval explicitly in the task board Authorization line; the summary attributes the grants to the developer's fix/redeploy instruction.
- Address the Cloud Run artifact cleanup policy separately under the developer's approval; do not change IAM/cleanup policy without approval.
