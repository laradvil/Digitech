# Programmer's Update Summary

## Instructions

> This section is `READONLY`. Only the developer may update it.

- Record your work under **Recent Changes Summary**.
- The summary covers the whole current task. Add review fixes without discarding earlier work.
- Replace it only when you start a new task.

## Recent Changes Summary

**Branch:** `phase-00/firebase-totp-live-verification`
**Round:** 2

### Contract Compliance

- Reuse order: fix only the harness invocation/cleanup paths, reusing the proven callable pattern from the emulator suite (`functions.trusted-operations.e2e.ts` `callFunction`: POST `{data}` with explicit `Authorization: Bearer <idToken>`) instead of SDK `httpsCallable` token attachment; committed `functions/` handlers, emulator wiring/scripts, and `.firebaserc` unchanged. No IAM/invoker changes (functions verified read-only as public-invoker callable in `us-central1`), no console UI integration, `apps/landing`/`libs/landing/**` untouched.
- Tailwind CSS v4 remains the primary styling method; this task touches only the Node harness and runbook Markdown — no UI, Tailwind utilities, or custom CSS. External/responses are narrowed from `unknown` with Zod/`isRecord` (no `any`), per the Project Contract.

### Changes

- Callable invocation: replaced `httpsCallable(getFunctions(...))` with direct callable-protocol `fetch` to `https://<region>-posisu-dev.cloudfunctions.net/<name>` (region env-overridable, default `us-central1` as deployed), forcing a fresh ID token (`getIdToken(true)`) from the signed-in user before every call and sending it explicitly as the bearer token. Non-OK responses and callable `error` payloads now fail with sanitized `name`, HTTP status, and error status/message only (no token/data), so a front-end 401 is distinguishable from a handler `FAILED` result in the next run's output.
- Cleanup: replaced the single-account `DELETE /v2/projects/{id}/accounts/{uid}` (returned 404 in the live run) with `POST /v2/projects/{id}/accounts:batchDelete` (`{localIds:[uid]}` — the endpoint that succeeded manually), inspecting any per-id `errors` in the response and failing cleanup if present. Firestore `authSessions`/`accounts` deletion unchanged.
- Runbook: added troubleshooting for callable 401 (harness now sends the explicit refreshed token; region must match the deployed region; do not change IAM/invoker — verified public callable) and noted the `batchDelete` cleanup endpoint.
- Diagnostics (read-only, no mutations): `firebase functions:list` shows all functions ACTIVE in `us-central1`; `establishsession` Cloud Run IAM already grants `roles/run.invoker` to `allUsers` with `deployment-callable: true`; unauthenticated and invalid-token curl probes reach the handler/framework as expected (200 `FAILED` / 401 `UNAUTHENTICATED`), isolating the failure to the SDK invocation path rather than deployment/IAM. Live rerun itself is left to the Reviewer per the developer's instruction.

### Review fixes

- Round 2, Finding 1 (deployed function verification failure): deployed logs showed `verifyIdToken failed code=auth/insufficient-permission` — the function's service account (default Compute SA) had only `roles/cloudbuild.builds.builder`, so the D9 `verifyIdToken(token, true)` revocation lookup (and Firestore Admin access) failed and surfaced as `FAILED/INVALID_CREDENTIALS`. Fixed deployed-side under the developer's fix/redeploy instruction: granted the function SA `roles/datastore.user` + `roles/firebaseauth.admin` on `posisu-dev`; added sanitized diagnostic logging (`verifyIdToken` error code/message, account-lookup uid/status) and normalized the framework-auth fallback shape in `authenticate()`; rebuilt and redeployed `functions`+`firestore:rules` to `dev` (new revision 00002 serving all harness-critical functions; a follow-up deploy reports no source changes). Also restored the public `roles/run.invoker` binding (`allUsers`) on the six callable services that lacked it after the first partial deploy (`consumeinvitation`, `enrolltotp`, `listinvitations`, `readsession`, `updateworkspacetransferpermission`, `verifytotpchallenge`) — callable token verification still happens inside the functions. Live rerun then passed end to end (see runbook outcome).
- Round 2, Finding 2 (cleanup 404 false negative): root cause was the wrong API base — account endpoints are `/v1/projects/{id}/accounts:*` per the Admin SDK user-management URL builder (the `/admin/v2/...` and `/v2/...` forms 404; `/admin/v2` is project-config only), and `batchDelete` requires `force: true`. Harness now uses the v1 base for `accounts:update`/`batchDelete`/`lookup`, sends `force: true`, and verifies deletion via `accounts:lookup`. Live cleanup now reports clean removal with no 404.
- Round 2, Finding 3 (deploy cleanup-policy warning): left unchanged (no artifact cleanup policy created); deploy exits 1 on that warning only, as before. Noted for separate developer approval.
- Additional live-run fixes found while rerunning: mark the disposable user's email verified via `accounts:update` (enrollment requires it, mirroring bootstrap); accept `auth/multi-factor-auth-required` (current SDK code); wait for the next TOTP window before the challenge sign-in (one-time codes cannot be replayed in the enrollment window).
- Live rerun outcome (developer-approved operations): full pass — config verified, password-only `MFA_PENDING`, real TOTP enrollment, challenge sign-in with second-factor claim, `enrollTotp`/`verifyTotpChallenge`/`establishSession` ACTIVE, automatic cleanup confirmed. Sanitized outcome recorded in the runbook; no credentials recorded anywhere. Checklist items not ticked by the Programmer; awaiting Reviewer re-review.

### Notes for Reviewer

- IAM changes made under the developer's fix/redeploy instruction (task board previously required approval for IAM): function SA gained `roles/datastore.user` + `roles/firebaseauth.admin`; six callable services regained public invoker. Please confirm these match the intended callable deployment model.
- Deploy still exits 1 on the missing artifact cleanup policy warning only (Finding 3, separate approval); all functions now report the new source hash with no changes detected.
- Programmer rounds normally forbid running tests/linters/live runs; the developer's fix/redeploy/rerun instruction governed this round (build, dry-run, lint/format, deploy, and the live harness were executed). Emulator config/scripts unchanged.
