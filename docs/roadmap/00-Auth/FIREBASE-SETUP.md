# Phase 00 Firebase Setup (Non-Production)

Current non-production Firebase configuration for Phase 00 Auth. This records
project wiring only — it is not a production deployment guide, and no rules or
functions are deployed to this project by this setup.

## Project

- Firebase project: `posisu-dev` (development only; there is no production
  project in this repository).
- CLI alias: `.firebaserc` maps `dev` → `posisu-dev`. No `default` project is
  set. Check with `pnpm exec firebase use` before any future deploy and always
  pass an explicit `--project`.
- A Web app is registered for the project. Its generated web config
  (`apiKey`, `authDomain`, `projectId`, `appId`, …) is client configuration,
  not an authorization secret — but no app consumes Firebase yet, so no config
  values are committed here. When the console app is wired to Firebase
  (after the backend freeze), that config belongs with the app's environment
  configuration.

## Authentication configuration

- Firebase Authentication upgraded to Identity Platform.
- **Email/Password** sign-in provider: enabled.
- Project MFA: `mfa.state = ENABLED` (MFA available; not `MANDATORY` for
  every user).
- TOTP second-factor provider: `state = ENABLED`,
  `totpProviderConfig.adjacentIntervals = 5`.
- SMS MFA: not enabled (`mfa.enabledProviders` is absent; the configured
  second factor is TOTP).

Enabling TOTP makes it available to Firebase Auth; it does not enroll any
user or implement enrollment/sign-in UI. Per `POLICY.md`, platform ADMINs must
enroll TOTP and the trusted boundary rejects ADMIN access without a verified
TOTP second factor. The staged, approval-gated harness and runbook for real
non-production ADMIN enrollment and TOTP sign-in verification live in
[`FIREBASE-TOTP-E2E.md`](./FIREBASE-TOTP-E2E.md); no live run has been
executed as part of preparing them.

### How to inspect

- Console: **Authentication → Sign-in method** (Email/Password) and the
  Identity Platform MFA/TOTP settings for `posisu-dev`.
- API: read the project config via the Identity Toolkit Admin v2
  `projects/{projectId}/config` endpoint and confirm the `mfa` fields above.
  The full Fish-shell command sequence (including the earlier correction that
  `mfa.state` must be set alongside the TOTP provider config) is recorded in
  [`dotka/developer-lessons.md`](../../../dotka/developer-lessons.md) — follow
  it rather than re-deriving tokens or payloads here. Never commit access
  tokens, service-account keys, or the bootstrap operator secret.

## Emulator and deployment boundary

- Emulator work is isolated: `firebase.json` keeps the Auth (9099), Firestore
  (8080), and Functions (5001) emulators, and the `test:rules` /
  `test:functions` scripts explicitly target the demo project
  `demo-phase00`. The `dev` alias does not change those commands.
- No cloud deployment to `posisu-dev` is part of this task. Rules/functions
  deployment config in `firebase.json` is for a later, explicitly approved
  deploy against `--project dev` after checking `firebase use`.
- Secrets (service-account credentials, bootstrap operator secret) stay in
  Secret Manager or an untracked local environment — never in Git.
