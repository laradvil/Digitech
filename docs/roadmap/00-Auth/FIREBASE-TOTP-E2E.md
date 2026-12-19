# Phase 00 Firebase TOTP E2E Verification (Non-Production)

Repeatable, opt-in verification that a **real** Identity Platform TOTP
sign-in on the dedicated non-production project `posisu-dev` produces a token
the trusted Phase 00 boundary (`functions/`) accepts, and that password-only
platform ADMIN sign-in cannot establish an ACTIVE session.

This runbook is the execution plan. **No step below has been run against the
cloud project as part of preparing it** — deployment, identity creation, and
Identity Platform interaction are staged here and wait for the developer to
approve these concrete operations (Phase 0). Do not improvise targets,
secrets, or commands outside this plan.

## What the harness proves

`scripts/firebase-totp-e2e.mjs` (root script `verify:totp-e2e`) drives the
real project end to end and asserts, in order:

1. Live project config is `mfa.state = ENABLED`, TOTP provider `ENABLED`,
   `adjacentIntervals = 5` (read back via the Identity Toolkit Admin v2
   config API before any mutation).
2. A password-only sign-in token carries **no** TOTP second-factor claim, and
   `establishSession` returns `MFA_PENDING` (never `AUTHENTICATED`/`ACTIVE`).
3. Enrolling a real TOTP factor in Identity Platform, then a fresh password
   sign-in, raises `auth/multi-factor-required`; resolving the challenge with
   a freshly computed TOTP code yields a token whose
   `firebase.sign_in_second_factor` claim is `totp`.
4. `enrollTotp` records enrollment and `verifyTotpChallenge` returns
   `AUTHENTICATED` with an `ACTIVE` session.
5. `establishSession` called directly with the TOTP-verified token returns
   `AUTHENTICATED`/`ACTIVE` outright.
6. The disposable identity and its Firestore documents are cleaned up
   afterwards (unless explicitly kept for debugging).

The harness seeds the same `accounts/{uid}` document `bootstrapFirstAdmin`
writes (`platformAdmin: true`, `totpStatus: NOT_ENROLLED`, …) for a generated
disposable identity, instead of consuming the one-time bootstrap — each run
is repeatable and leaves no ADMIN behind. The bootstrap path itself remains
covered by the emulator trusted-operations suite.

## Prerequisites

- A shell with `gcloud` and the repo's `firebase-tools`
  (`pnpm exec firebase`), run from the repository root.
- Signed in to Google (`gcloud auth login`) with an account allowed to administer
  `posisu-dev`; never paste the resulting token anywhere.
- The registered Firebase **web app** config values for `posisu-dev` (from the
  Firebase console) — only the `apiKey` is needed, supplied at run time via
  environment, never committed.
- Node 22 + installed workspace dependencies (`pnpm install` if needed).

All secrets stay in the operator's shell environment only: the web `apiKey`
(client config, not an authorization secret), the generated disposable
password, and the TOTP secret/code. The harness generates the disposable
password and email in memory (`posisu-totp-e2e-<uuid>@example.test`) and
never prints passwords, TOTP secrets/codes, or ID tokens.

## Phase 0 — Developer approval (required before any cloud mutation)

The developer approves this exact target and operation set, in this order:

- Target project: **`posisu-dev` only** (alias `dev` in `.firebaserc`).
  Production projects and `demo-phase00` are out of scope for the live run.
- Read the project Auth configuration.
- Deploy `functions` + Firestore rules to `dev` (Phase 2).
- Create one disposable Auth test identity, seed its `accounts` document,
  enroll a TOTP factor, sign in with password + TOTP, and call
  `establishSession` / `enrollTotp` / `verifyTotpChallenge` (Phase 3).
- Delete that Auth identity and its `accounts`/`authSessions` documents
  (Phase 4). Audit events are retained; they contain no credentials.

Only then set the harness approval gate (value below). Approval for one run
does not carry to other targets or operation sets.

## Phase 1 — Exact target checks (read-only)

Run these first; every one must report `posisu-dev` or fail closed:

```fish
pnpm exec firebase use --json        # active project contains posisu-dev
gcloud config get-value project      # posisu-dev
```

```fish
set PROJECT_ID posisu-dev
set ACCESS_TOKEN (gcloud auth print-access-token)
curl -sS \
  "https://identitytoolkit.googleapis.com/admin/v2/projects/$PROJECT_ID/config" \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "X-Goog-User-Project: $PROJECT_ID"
```

Expected in the response: `mfa.state` is `ENABLED`; a `providerConfigs`
entry has `state: ENABLED` and `totpProviderConfig.adjacentIntervals: 5`;
`mfa.enabledProviders` is absent (SMS MFA not enabled). The harness repeats
this check itself and aborts before creating anything if it does not hold.
Do not change Identity Platform settings as part of this task; if the check
fails, stop and report — changing settings needs its own approved task.

Emulator isolation is unchanged by design: `test:rules` / `test:functions`
still target `demo-phase00` explicitly.

## Phase 2 — Deploy the trusted boundary to `dev` (gated)

Only after Phase 0 approval. This is the sole deployment this plan includes;
it changes no emulator scripts or ports:

```fish
pnpm exec firebase deploy --project dev --only functions,firestore:rules
```

Notes:

- Always pass `--project dev` explicitly; never rely on a remembered active
  project. Re-check with `pnpm exec firebase use` first.
- The functions read `PHASE00_BOOTSTRAP_OPERATOR_SECRET` only in the
  bootstrap handler; this harness does not call bootstrap, so no new secret
  is introduced by the run. If a future run needs bootstrap, set that secret
  in Secret Manager / the functions environment — never in Git.
- Record the deployed functions region from the deploy output; the harness
  defaults to `us-central1` (`POSISU_TOTP_E2E_FUNCTIONS_REGION` overrides).

## Phase 3 — Run the harness (gated)

Fish shell, from the repository root. Fill `FIREBASE_WEB_API_KEY` from the
registered web app in your local environment — do not store it in a file in
the repo:

```fish
set -x POSISU_TOTP_E2E_TARGET_PROJECT_ID posisu-dev
set -x POSISU_TOTP_E2E_APPROVED APPROVED_FOR_POSISU_DEV_TOTP_E2E
set -x FIREBASE_WEB_API_KEY <web-api-key-from-console>
# Optional: set -x POSISU_TOTP_E2E_FUNCTIONS_REGION us-central1
# Optional debugging: set -x POSISU_TOTP_E2E_KEEP_USER 1

pnpm run verify:totp-e2e -- --dry-run   # plan only: no network, no mutations
pnpm run verify:totp-e2e
```

The harness fails closed unless the target env is exactly `posisu-dev` and
the approval env matches Phase 0; `--dry-run` validates the gates and prints
the plan without touching the project.

Expected sanitized output (uids/emails vary; no secrets ever printed):

```text
[target] Project config verified: MFA ENABLED, TOTP ENABLED (adjacentIntervals=5).
[setup] Disposable identity created (uid=...).
[setup] Seeded accounts doc: platformAdmin=true, totpStatus=NOT_ENROLLED.
[deny] Password-only ADMIN sign-in stopped at MFA_PENDING.
[enroll] Real TOTP factor enrolled in Identity Platform.
[challenge] TOTP sign-in resolved; second-factor claim verified.
[boundary] enrollTotp + verifyTotpChallenge -> AUTHENTICATED/ACTIVE.
[boundary] establishSession with TOTP token -> AUTHENTICATED/ACTIVE.
[cleanup] Disposable Auth user and Firestore documents removed.
[pass] Real TOTP enrollment/sign-in verified against the trusted boundary.
```

## Phase 4 — Cleanup and verification

By default the harness cleans up after itself, pass or fail:

- signs out, deletes the disposable Auth user (Identity Toolkit Admin v2
  `accounts:batchDelete` — the single-account DELETE returned 404 in the
  first live run), confirms deletion via `accounts:lookup` (only HTTP 404,
  or HTTP 200 with no users listed, counts as deleted — any other lookup
  status or a malformed 200 body fails cleanup), and deletes its
  `accounts/{uid}` document and `authSessions` documents;
- retains redacted `authAuditEvents` (no credentials, tokens, or TOTP data)
  and idempotency/rate-limit bookkeeping for the deleted uid — these are
  inert once the identity is gone and serve as the run's audit evidence.

`POSISU_TOTP_E2E_KEEP_USER=1` skips deletion for debugging only. If cleanup
reports failures, delete manually before finishing: the Auth user in
**Authentication → Users**, plus the `accounts/{uid}` and matching
`authSessions` documents in Firestore. Verify afterwards:

- the disposable email no longer exists under Authentication → Users;
- `accounts/{uid}` and its sessions are absent in Firestore;
- `pnpm exec firebase use` still reports only the `dev` alias, and no
  production/default project was ever configured.

## Live run outcome (2026-12-19)

Executed after developer approval (Phase 0 operations). Result: **pass**.

- Preflight verified `mfa.state = ENABLED`, TOTP provider `ENABLED`,
  `adjacentIntervals = 5` on `posisu-dev`.
- Password-only platform ADMIN sign-in stopped at `MFA_PENDING`.
- Real TOTP factor enrolled; fresh sign-in required and resolved the TOTP
  challenge; `firebase.sign_in_second_factor = totp` verified.
- `enrollTotp` + `verifyTotpChallenge` reached `AUTHENTICATED`/`ACTIVE`,
  and direct `establishSession` with the TOTP token reached
  `AUTHENTICATED`/`ACTIVE`.
- Automatic cleanup removed the disposable Auth user and its
  `accounts`/`authSessions` documents; audit evidence retained.

Deployed-side corrections required for the pass: the functions' service
account needed `roles/datastore.user` and `roles/firebaseauth.admin`
(the D9 `verifyIdToken(token, true)` revocation lookup failed with
`auth/insufficient-permission` before that), six callable services needed
their public `roles/run.invoker` binding restored (lost in the first
partial deploy; allow a minute for propagation), and the functions were
redeployed (new revision) with sanitized diagnostic logging. The
artifact cleanup-policy deploy warning remains a separate item and was
not changed.

## Troubleshooting

- **Refuses to run / gate failed** — one of the Phase 0 env gates is missing
  or the target is not exactly `posisu-dev`. Fix the environment; never work
  around the gate by editing the target constant.
- **`gcloud auth print-access-token` fails** — run `gcloud auth login` and
  confirm the account can administer `posisu-dev` (Phase 1).
- **Project config assertion fails** — stop. The live MFA/TOTP settings do
  not match `FIREBASE-SETUP.md`; changing them is a separate approved task
  (see `dotka/developer-lessons.md` for the known `mfa.state` pitfall).
- **No `auth/multi-factor-required` on fresh sign-in** — enrollment did not
  persist; check the `[enroll]` step output and Authentication → Users MFA
  column for the disposable user (with `KEEP_USER=1` to inspect).
- **Invalid TOTP code** — system clock skew or a truncated run across a
  30-second boundary; `adjacentIntervals = 5` tolerates drift, so persistent
  failures mean the seed decode or clock is wrong — stop and report the
  sanitized step output, never the secret/code.
- **Missing `sign_in_second_factor=totp` claim** — the resolved token is not
  a second-factor sign-in; do not proceed to `enrollTotp`. Report the step
  output (the claim name/value is not secret).
- **Callable HTTP 401 before any `[boundary]` step** — the harness now
  calls the regional callable endpoint directly with an explicitly refreshed
  bearer token (SDK `httpsCallable` was rejected by the Cloud Run front end
  in the first live run). Confirm `POSISU_TOTP_E2E_FUNCTIONS_REGION` matches
  the deployed region (`us-central1`) and report only the sanitized
  `Callable <name> failed (HTTP ...)` line. Do not change IAM/invoker
  settings — the deployed callable services are public-invoker by design
  (token verification happens inside the functions) and were verified
  read-only as such.

## Out of scope

Console UI/Firebase SDK integration (frontend Auth stays gated by the
backend freeze), production configuration, Identity Platform setting changes,
emulator project/script changes, and any use of non-generated identities.
