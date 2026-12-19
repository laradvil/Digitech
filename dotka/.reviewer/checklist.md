# Review Checklist

> Written by the Reviewer or the developer.

**Branch:** `phase-00/firebase-totp-live-verification`
**Base:** `phase-00/firebase-totp-e2e` (`712fe07`)
**Reviewed round:** 2
**Status:** `APPROVED`

## Checks

- [x] Review scope — reviewed Round 2 working tree: `functions/src/handlers.ts`/`trusted-boundary.ts` (sanitized diagnostics, framework-auth fallback), `scripts/firebase-totp-e2e.mjs` (v1 cleanup base/force/lookup, email verified, MFA error alias, next TOTP window), runbook live-outcome section, task board/summary. No unrelated changes; emulator config/scripts/app code/landing untouched; IAM/deployment changes per the developer's fix/redeploy instruction.
- [x] Live pass evidence — two consecutive fresh reruns with the API key/target/approval exited 0: config verified, password-only MFA_PENDING, real TOTP enrollment, challenge sign-in with `firebase.sign_in_second_factor=totp`, `enrollTotp`/`verifyTotpChallenge`/`establishSession` -> AUTHENTICATED/ACTIVE, cleanup removed the Auth user/Firestore docs, `[pass]`. Disposable identity/account/sessions removed; audit evidence retained.
- [x] Functions diff — sanitized diagnostics (`uid/found/status`; `verifyIdToken` code/message, no token material) and the framework-auth fallback normalization (`request.auth.token` + synthesized `uid`); build/typecheck exits 0; live harness exercises the critical functions. Emulator suite could not run (no `java` binary; JVM dirs lack executables) — suggestion to run with Java 25 if available.
- [x] Harness diff — v1 `/accounts:batchDelete` with `force:true` + `/accounts:lookup` deletion verification, email verified via `/accounts:update`, accepts `auth/multi-factor-auth-required`, waits for the next TOTP window; dry-run gates (missing/invalid exit 1; gates set exit 0 plan), `oxfmt`/`eslint`/`node --check` clean; live rerun pass/cleanup confirmed.
- [x] IAM grants — default Compute SA has `roles/cloudbuild.builds.builder`, `roles/datastore.user`, `roles/firebaseauth.admin` on posisu-dev (re-confirmed); `establishsession`, `enrolltotp`, `verifytotpchallenge`, `consumeinvitation`, `listinvitations`, `readsession`, `updateworkspacetransferpermission` all have `allUsers` `roles/run.invoker` (re-confirmed). Grants match the public callable/Admin SDK model; summary attributes them to the developer's fix/redeploy instruction. The task board Authorization line does not explicitly record IAM approval — suggestion to document.
- [x] Deploy/cleanup policy — functions+rules up to date (deploy skipped all functions); deploy exits 1 only on the missing artifact cleanup policy in us-central1; separate developer approval required; not changed.
- [x] Task board status — Status/Deployment outcome still Blocked/401 from the first run; runbook/summary record the Round 2 pass; suggestion to update the task board (orchestrator).

## Findings

All resolved:

1. **Resolved — establishSession INVALID_CREDENTIALS** — the function SA now has `roles/datastore.user` + `roles/firebaseauth.admin`, the callable invokers are intact, and the functions were redeployed; the live rerun passes end to end (exit 0, full sanitized flow).
2. **Resolved — cleanup 404 false negative** — the harness now uses the v1 `/accounts:batchDelete` with `force:true` and verifies deletion via `/accounts:lookup`; the live rerun reports clean removal and exits 0.
3. **Resolved — deploy/functions/harness diffs** — the functions build passes, the harness dry-run/lint/format checks pass, and the live harness exercises the fixed paths; the deploy cleanup-policy warning remains a separate item.

No other open findings.

## Suggestions (non-blocking, not fixed)

- Run the emulator functions suite with Java 25 if a Java binary is available (the current environment's JVM dirs lack executables) to regression-test the `authenticate()` fallback; not required for the live acceptance.
- Harden the cleanup lookup: require HTTP 200 with empty/absent users (or 404 as not found) and fail on other non-OK responses, avoiding a false pass if the lookup errors.
- Update the task board Status/Deployment outcome to the Round 2 pass and the separate cleanup-policy item (orchestrator); the Round 2 changes remain uncommitted (HEAD `712fe07`), so the Programmer should commit after this approval.
- Record the IAM approval explicitly in the task board Authorization line; the summary attributes the grants to the developer's fix/redeploy instruction.
- Address the Cloud Run artifact cleanup policy separately under the developer's approval; do not change IAM/cleanup policy without approval.
