# Phase 00 — Auth Manual Testing Guide

> Developer-owned testing module. Generated from the Phase 00 implementation and specs
> (`FRONTEND-SCREENS.md`, `FRONTEND-STATE-MACHINE.md`, `CONFORMANCE.md`, `POLICY.md`).
> This guide is **not** a sign-off: the final Phase 00 approval is yours, after
> reviewing the automated matrices and running the manual cases below.
> **Keep in sync:** Bahasa Indonesia version [`testing-instruction-id.md`](./testing-instruction-id.md) -
> update both files whenever either changes (same case ids).

## Contents

1. [How to use this guide](#1-how-to-use-this-guide)
2. [Environment setup](#2-environment-setup)
3. [Test data: accounts, codes, tokens](#3-test-data-accounts-codes-tokens)
4. [Automated suites (run first)](#4-automated-suites-run-first)
5. [Sign-in](#5-sign-in)
6. [Platform ADMIN TOTP (challenge + enrollment)](#6-platform-admin-totp-challenge--enrollment)
7. [Activation](#7-activation)
8. [First-ADMIN bootstrap](#8-first-admin-bootstrap)
9. [Password reset / change / admin reset](#9-password-reset--change--admin-reset)
10. [Lock / unlock overlay](#10-lock--unlock-overlay)
11. [Session-expired outcomes](#11-session-expired-outcomes)
12. [Suspended / revoked / authorization denials](#12-suspended--revoked--authorization-denials)
13. [Offline (`SERVICE_UNAVAILABLE`)](#13-offline-service_unavailable)
14. [Rate-limited outcomes](#14-rate-limited-outcomes)
15. [Unavailable service on protected operations](#15-unavailable-service-on-protected-operations)
16. [Cross-cutting checks](#16-cross-cutting-checks)
17. [Not manually reachable (covered by automation)](#17-not-manually-reachable-covered-by-automation)
18. [Sign-off record](#18-sign-off-record)

---

## 1. How to use this guide

- Every case has an id (`TC-<area>-NN`), a checkbox, and three lines:
  **Does** (the action), **Expect** (the observable result), **Edges** (the adjacent
  states worth probing in the same pass).
- Tick a case only when you observed the expected result yourself. Record the
  round/branch and any deviation in the sign-off table.
- Priority: cases marked **[P0]** are required before Phase 00 can close;
  **[P1]** are edge/robustness checks you should still try to cover.
- Anything the running dev app cannot produce is listed in
  [§17](#17-not-manually-reachable-covered-by-automation) with the automated
  suite that covers it instead. Do not mark those as manual passes.

## 2. Environment setup

- **Run the console (mock backend):**
  ```bash
  pnpm install
  pnpm exec nx run @app/console:serve
  ```
  Open the printed URL. In development the app uses the in-memory mock adapter
  (`provideConsoleDataAccessMock`, ~250 ms simulated latency), so no Firebase
  project or emulator is needed for manual UI testing.
- **Reset between cases:** sign out from the topbar; or clear site data
  (Application → Storage → Clear site data) in devtools. A reload ends the Phase 00
  mock session (its state is in memory; the persisted id alone grants nothing), but
  the legacy mock may restore its own user, so a reload alone is *not* a full reset.
- **Two-context tests** (session revocation, account switching): use a normal
  window plus a private window, or two browsers.
- **Viewport/density:** test at 360 px, 768 px and 1280 px; switch
  loose/compact density and en/id language in Settings.
- **Reduced motion:** enable it in the OS/browser settings.
- **Screen reader:** NVDA (Windows) or VoiceOver (macOS/iOS) for the announcement
  cases.
- **Dev testing panel:** in dev builds a floating panel sits bottom-right on every
  screen (collapsed by default). Expand it to switch the Phase 00 auth mock
  **ONLINE/OFFLINE** and to **quick-login** any seeded account (it prefills the
  sign-in form and shows the TOTP hint for admins). It is mock-only and excluded
  from production builds.
- **Remaining limits:** advancing the mock clock (12-hour expiry, idle lock) and
  boundary revocation have no UI controls (see §17); use the automated suites.

### Dev testing panel cases

- [x] **TC-DP-01 [P0] · Panel presence and gating**
  - **Does:** load any route in the dev app and expand the panel; then check the production build output (`nx build @app/console --configuration=production`).
  - **Expect:** the panel is present in dev on auth and console routes; the production bundle contains no panel code or seeded credentials.
  - **Edges:** collapse/expand works and the panel does not block page content.

- [x] **TC-DP-02 [P0] · Offline toggle**
  - **Does:** uncheck ONLINE (→ OFFLINE), try a fresh sign-in or unlock, then check it again.
  - **Expect:** while OFFLINE, fresh credential operations fail with the unavailable outcome and no local verification; an already `ACTIVE` session is retained and not locked; ONLINE restores normal operations.
  - **Edges:** only the Phase 00 auth mock is affected (legacy console data is not); the indicator and the polite announcement update.

- [x] **TC-DP-03 [P0] · Quick-login prefill**
  - **Does:** pick an OWNER from the dropdown, then an ADMIN.
  - **Expect:** navigates to `/auth/sign-in` with email + password prefilled; the ADMIN selection also shows the TOTP hint `123456`. Submit stays yours to press (MFA remains part of the flow).
  - **Edges:** the handoff is single-use (reloading sign-in does not re-prefill); the password is not persisted beyond the form.

- [x] **TC-DP-04 [P1] · Accessibility**
  - **Does:** operate the panel with keyboard and a screen reader.
  - **Expect:** the expand button exposes `aria-expanded`, controls are labelled, the online/offline change is announced once, no motion dependency.

## 3. Test data: accounts, codes, tokens

Seeded Phase 00 mock fixtures (`libs/console/data-access-mock/src/lib/seeds/phase00-auth.ts`).
All data is fake and mock-only.

| Role | Email | Password | Notes |
| --- | --- | --- | --- |
| Platform `ADMIN` (TOTP enrolled) | `admin@phase00.example.test` | `admin-password` | TOTP **123456** |
| Platform `ADMIN` (not enrolled) | `admin-unenrolled@phase00.example.test` | `admin-unenrolled-password` | enrollment on first sign-in |
| Workspace `OWNER` (default ws) | `owner@phase00.example.test` | `owner-password` | sole OWNER of default workspace |
| Workspace `CASHIER` (default ws) | `cashier@phase00.example.test` | `cashier-password` | |
| Harbor `OWNER` A / B | `harbor-owner-a@phase00.example.test` / `harbor-owner-b@…` | `harbor-owner-password` | two owners, same workspace |
| Harbor `CASHIER` | `harbor-cashier@phase00.example.test` | `cashier-password` | cross-workspace target |
| Pending-workspace `OWNER` | `pending-owner@phase00.example.test` | `pending-owner-password` | workspace onboarding `PENDING` |
| Pending-workspace `CASHIER` | `pending-cashier@phase00.example.test` | `pending-cashier-password` | |
| Inactive probes | `pending-activation@…`, `suspended@…`, `revoked@…`, `disabled@…` | `inactive-password` | must all fail identically |

- **TOTP code (seeded fixtures):** `123456`.
- **Pending member invitation:** token `phase00-seed-invitation-token`, bound email
  `invitee@phase00.example.test` → `/auth/activation?token=phase00-seed-invitation-token&email=invitee@phase00.example.test`
- **Expired invitation:** token `phase00-expired-invitation-token` (bound email
  `expired-invitee@phase00.example.test`).
- **Workspaces:** default (`ACTIVE`, transfers allowed), harbor (`ACTIVE`,
  transfers off), pending (`PENDING`).

## 4. Automated suites (run first)

| Command | Covers | Notes |
| --- | --- | --- |
| `pnpm verify` | typecheck, lint, build, Vitest | The same matrix the Reviewer runs; expect all steps green. |
| `pnpm test` | full Vitest suite | Frontend specs, mock conformance, domain schemas. |
| `pnpm test:rules` | Firestore rules (emulator) | Needs the Firebase emulator. |
| `pnpm test:functions` | trusted operations (auth+firestore+functions emulators) | Needs Java + the functions build. |
| `pnpm verify:totp-e2e` | live TOTP against `posisu-dev` | Opt-in, requires the gated setup in `FIREBASE-TOTP-E2E.md`. |

The automated suites are the authority for timing, offline, expiry and revocation
states; the manual cases below focus on what you can actually observe in the UI.

---

## 5. Sign-in

Route: `/auth/sign-in`.

- [x] **TC-SI-01 [P0] · Workspace OWNER signs in**
  - **Does:** enter `owner@phase00.example.test` / `owner-password`, submit.
  - **Expect:** lands on the console (orders surface), topbar shows the identity,
    nav filtered by the OWNER permissions: Dashboard, Orders, Products, Categories,
    Reports, Image Gallery, Users, Settings - **no Workspaces** (admin-only).
  - **Edges:** with ~250 ms latency the submit is disabled in flight (double-click
    once). A hard reload signs you out in the dev mock (the in-memory mock loses the
    session, so revalidation returns `UNAUTHENTICATED`); reload-restore is covered by
    the automated bootstrap specs, not manually.

- [x] **TC-SI-02 [P0] · Platform ADMIN signs in with TOTP**
  - **Does:** sign in as `admin@phase00.example.test` / `admin-password`.
  - **Expect:** navigates to `/auth/admin-mfa` (not the console), asks for the 6-digit code.
  - **Edges:** entering `123456` completes sign-in and lands on the console. A global
    ADMIN seeing the **full 9-entry menu** (including Users and Workspaces) is correct -
    the admin-only entries are additions, not the only ones. Negative control: the
    CASHIER must see only Dashboard, Orders, Reports, Settings.

- [x] **TC-SI-03 [P0] · ADMIN without TOTP enrolment**
  - **Does:** sign in as `admin-unenrolled@phase00.example.test` / `admin-unenrolled-password`,
    then use the **Setup authenticator** action below the code field.
  - **Expect:** the MFA screen opens on the **challenge** form with a "Setup authenticator"
    action; submitting `123456` before enrolling is rejected as **invalid code** by design
    (`AUTH-06`: an unenrolled ADMIN can never reach `ACTIVE`). Clicking Setup authenticator
    shows the enrollment step; entering `123456` there enrolls and completes the challenge,
    landing on the console.
  - **Edges:** no path reaches the console before enrollment completes.

- [x] **TC-SI-04 [P0] · Wrong password**
  - **Does:** `owner@phase00.example.test` + a wrong password.
  - **Expect:** stays on the screen with generic copy; no hint about which field was wrong.
  - **Edges:** the form remains usable for a retry; no session is created.

- [x] **TC-SI-05 [P0] · Unknown email is indistinguishable from wrong password**
  - **Does:** `nobody@phase00.example.test` + any password.
  - **Expect:** exactly the same generic error as TC-SI-04 (no "account not found").
  - **Edges:** compare copy side by side with TC-SI-04.

- [x] **TC-SI-06 [P0] · Inactive accounts are indistinguishable**
  - **Does:** try `pending-activation@…`, `suspended@…`, `revoked@…`, `disabled@…`
    (all `inactive-password`).
  - **Expect:** all four produce the same generic invalid-credentials outcome.
  - **Edges:** no account-status wording leaks; no route changes.

- [x] **TC-SI-07 [P1] · Client-side password policy**
  - **Does:** enter a 5-character password.
  - **Expect:** inline validation, no request sent (the provider minimum is 6, no
    extra character-class rules).
  - **Edges:** 6 lowercase-only characters are accepted by validation.

- [x] **TC-SI-08 [P1] · Password reveal toggle**
  - **Does:** toggle the reveal icon inside the password field.
  - **Expect:** masks/unmasks the value, `aria-pressed` reflects the state, focus stays in the field.
  - **Edges:** the value is never shown in a URL or persisted.

- [x] **TC-SI-09 [P1] · Already signed in**
  - **Does:** while signed in, navigate to `/auth/sign-in` (pasting the URL is a hard reload), and separately try an in-app navigation if one exists.
  - **Expect:** an in-app navigation is redirected immediately to the console. A **hard reload** signs you out in the dev mock: the in-memory mock loses the session, so revalidation returns `UNAUTHENTICATED` and the sign-in page is correct (the persisted id alone must never grant access - F1 rule). Reload-restore is covered by the automated bootstrap specs.
  - **Edges:** same for `/auth/activation` and `/auth/bootstrap` (signed-out-only routes). Browser Back is history/bfcache, not an authorization decision.

- [x] **TC-SI-10 [P0] · Keyboard and focus**
  - **Does:** use Tab/Shift+Tab and Enter only.
  - **Expect:** focus starts on the email field, order email → password → actions,
    focus is always visible, Enter submits.
  - **Edges:** the reveal toggle and the reset affordance are reachable and operable.

- [x] **TC-SI-11 [P1] · Password-reset affordance**
  - **Does:** follow the "forgot password" action.
  - **Expect:** navigates to `/auth/password-reset`.

- [x] **TC-SI-12 [P0] · Sign-out and back navigation**
  - **Does:** sign in, sign out from the topbar, then press Back.
  - **Expect:** lands on sign-in; Back does not restore the console; the identity is gone.
  - **Edges:** reload after sign-out stays signed out; `sessionStorage` no longer holds a session id.

## 6. Platform ADMIN TOTP (challenge + enrollment)

Route: `/auth/admin-mfa`.

- [x] **TC-MFA-01 [P0] · Correct code**
  - **Does:** after ADMIN password sign-in, enter `123456`.
  - **Expect:** session becomes ACTIVE, lands on the console, nav shows admin entries.
  - **Edges:** the code is cleared after submit; it is never persisted.

- [x] **TC-MFA-02 [P0] · Wrong code**
  - **Does:** enter a wrong 6-digit code.
  - **Expect:** stays on the screen with generic copy and an attempt counter; the field is cleared.
  - **Edges:** the counter is announced; the session stays `MFA_PENDING`.

- [x] **TC-MFA-03 [P0] · Five failures escalate**
  - **Does:** fail the code five times.
  - **Expect:** navigates to sign-in with a cooldown; the MFA challenge is terminated.
  - **Edges:** you cannot retry the same challenge; sign in again to get a new one.

- [x] **TC-MFA-04 [P1] · Cancel**
  - **Does:** use the cancel action.
  - **Expect:** returns to sign-in and ends the challenge.
  - **Edges:** Back from sign-in does not return to the challenge.

- [x] **TC-MFA-05 [P1] · Input constraints**
  - **Does:** type letters, spaces, or more than 6 digits.
  - **Expect:** only a 6-digit numeric code can be submitted.
  - **Edges:** paste of a 6-digit code works.

- [x] **TC-MFA-06 [P1] · Keyboard and announcements**
  - **Does:** operate the screen with the keyboard and a screen reader.
  - **Expect:** focus starts on the code input, one announcement per state change,
    the attempt counter update is announced, no per-keystroke noise.

## 7. Activation

Route: `http:localhost:4200/auth/activation?token=phase00-seed-invitation-token&email=invitee@phase00.example.test` (invitation link).

- [x] **TC-AC-01 [P0] · Valid member invitation**
  - **Does:** open the seeded link (token `phase00-seed-invitation-token`,
    email `invitee@phase00.example.test`), set a 6+ password twice, submit.
  - **Expect:** the bound email is shown read-only; success stores the ACTIVE
    session and lands on the console. The invitation is consumed (one-time).
  - **Edges:** reloading the link afterwards is a terminal invalid/expired outcome.

- [x] **TC-AC-02 [P0] · Reused link**
  - **Does:** reopen the same link after TC-AC-01 (sign out first).
  - **Expect:** generic invalid/expired `EmptyState`, no form, no retry.
  - **Dev-mock note:** reopening reloads the app and the in-memory mock re-seeds (the consumed invitation is forgotten), so the form reappears - expected in dev, not a failure. The terminal reused-link state is covered by the automated specs; it is only observable without a reload, which has no in-app path.

- [x] **TC-AC-03 [P0] · Expired link**
  - **Does:** open `/auth/activation?token=phase00-expired-invitation-token&email=expired-invitee@phase00.example.test`.
  - **Expect:** the same generic terminal invalid/expired state (no reason disclosed).

- [x] **TC-AC-04 [P0] · Email mismatch**
  - **Does:** use the valid token with a different `email` query value.
  - **Expect:** the same generic terminal state; nothing is activated.

- [x] **TC-AC-05 [P1] · Password mismatch / too short**
  - **Does:** enter different confirm values, then a 5-character password.
  - **Expect:** inline validation; no operation is sent.

- [x] **TC-AC-06 [P1] · Duplicate submit**
  - **Does:** double-click submit during the latency window.
  - **Expect:** only one operation runs (in-flight guard); no double activation.

- [x] **TC-AC-07 [P1] · Stale form**
  - **Does:** fill the form, then navigate to a different invitation link in the same tab.
  - **Expect:** the previous values/state are discarded and the new link starts fresh.

- [x] **TC-AC-08 [P1] · Password fields**
  - **Does:** reveal/hide both password fields.
  - **Expect:** masked by default, `aria-pressed` toggles, values are cleared after the attempt, never persisted.

## 8. First-ADMIN bootstrap

Route: `/auth/bootstrap` (restricted operator path; tested on the mock).

- [x] **TC-BS-01 [P0] · Bootstrap the first ADMIN**
  - **Does:** open `/auth/bootstrap` signed out; enter a **new** email (e.g.
    `bootstrap@phase00.example.test`) and a matching 6+ password.
  - **Expect:** a TOTP enrollment step appears; entering `123456` completes enrollment and challenge, the session becomes ACTIVE admin, and the console opens.
  - **Edges:** the bootstrap completion is one-time; the password is transient.

- [x] **TC-BS-02 [P0] · Closed after first success**
  - **Does:** sign out, return to `/auth/bootstrap`, try again.
  - **Expect:** submitting yields the permanently-unavailable `EmptyState`
    ("Bootstrap unavailable"), with no retry and no form.
  - **Edges:** the same terminal result appears for any input.

- [x] **TC-BS-03 [P0] · Existing account email**
  - **Does:** enter `owner@phase00.example.test` with a valid password.
  - **Expect:** the same terminal unavailable outcome (no takeover of an existing account).

- [ ] **TC-BS-04 [P1] · Resume enrollment after reload**
  - **Does:** after the credentials submit (TOTP step showing), reload the page.
  - **Expect:** the TOTP step is restored, not the credentials form (the MFA_PENDING session is revalidated) and no `CONFLICT`/closed state is shown.
  - **Note:** the dev mock loses the session on reload (see TC-SI-01); this case targets a persistent boundary.

- [ ] **TC-BS-05 [P1] · Password mismatch / short password**
  - **Does:** mismatched confirmation, then a 5-character password.
  - **Expect:** inline validation only, no operation.

- [ ] **TC-BS-06 [P1] · Duplicate submit**
  - **Does:** double-click "Bootstrap Admin" during latency.
  - **Expect:** one operation; the button is in-flight guarded.

- [ ] **TC-BS-07 [P1] · Already signed in**
  - **Does:** navigate to `/auth/bootstrap` with an active session.
  - **Expect:** the guard redirects away; the bootstrap form is not shown.

## 9. Password reset / change / admin reset

Routes: `/auth/password-reset`, `/auth/change-password`, `/auth/admin-password-reset`.

- [ ] **TC-PR-01 [P0] · Reset request never reveals existence**
  - **Does:** request a reset for a known email and for an unknown one.
  - **Expect:** the same acknowledgment in both cases; no email-existence hint.
  - **Edges:** the acknowledgment comes from the operation result, never local state.

- [ ] **TC-PR-02 [P1] · Reset-request rate limit**
  - **Does:** request a reset repeatedly for the same account (threshold: 3 per 15 min in the mock).
  - **Expect:** a cooldown message honoring `retryAfterSeconds`; submit disabled until it elapses.

- [ ] **TC-PR-03 [P0] · Change password (authenticated)**
  - **Does:** sign in as `owner@…`, open `/auth/change-password`, enter the current password plus a new one twice.
  - **Expect:** success; the new password works at the next sign-in.
  - **Edges:** a second tab/private window signed in with the same account lands on sign-in at its next check (other sessions are revoked).

- [ ] **TC-PR-04 [P0] · Wrong current password**
  - **Does:** enter a wrong current password.
  - **Expect:** generic failure, stays on the form, nothing changes.

- [ ] **TC-PR-05 [P1] · New-password validation**
  - **Does:** mismatch the new password, or use 5 characters.
  - **Expect:** inline validation, no operation.

- [ ] **TC-PR-06 [P0] · Admin-initiated reset (ADMIN only)**
  - **Does:** sign in as the enrolled ADMIN (TC-SI-02), open `/auth/admin-password-reset`, enter a target email.
  - **Expect:** a generic acknowledgment; the admin never sees the password or reset link.
  - **Edges:** a non-admin (e.g. OWNER) cannot reach the route (guard redirect).

- [ ] **TC-PR-07 [P1] · Transient fields**
  - **Does:** reveal/mask the password fields and finish an attempt.
  - **Expect:** values cleared after the attempt and never persisted.

## 10. Lock / unlock overlay

Lock via the topbar action (or the 15-minute idle timer). The overlay is not a route: it sits over the current console route; the URL becomes `/signin:lock` for the guarded lock entry.

- [ ] **TC-LK-01 [P0] · Lock retains context**
  - **Does:** sign in, open a console surface, lock.
  - **Expect:** protected content is hidden; identity/email are retained and announced; the prompt asks for the password only (no email, no PIN).
  - **Edges:** background order/stat refreshes pause while locked.

- [ ] **TC-LK-02 [P0] · Unlock with the password**
  - **Does:** enter the correct password.
  - **Expect:** the overlay closes and the same console content is restored after revalidation.

- [ ] **TC-LK-03 [P0] · Wrong password**
  - **Does:** enter a wrong password.
  - **Expect:** stays locked with generic copy and a failure counter; content stays hidden.

- [ ] **TC-LK-04 [P0] · Five failures**
  - **Does:** fail five times.
  - **Expect:** escalated to sign-in with a cooldown; the lock is not unlockable anymore.

- [ ] **TC-LK-05 [P1] · Sign out while locked**
  - **Does:** use the explicit sign-out exit.
  - **Expect:** lands on sign-in and clears identity/email; Back does not restore content.
  - **Edges:** a second rapid click cannot double-apply (single-flight).

- [ ] **TC-LK-06 [P1] · Back navigation while locked**
  - **Does:** press Back.
  - **Expect:** the locked guard keeps you locked/redirects; protected content does not reappear.

- [ ] **TC-LK-07 [P1] · Idle auto-lock (15 min)**
  - **Does:** sign in and leave the terminal idle past the inactivity timeout.
  - **Expect:** it auto-locks; activity resets the timer.
  - **Edges:** waiting 15 minutes is impractical manually — the idle-lock specs cover the timing; do this only if you can shorten the preference.

## 11. Session-expired outcomes

The panel is latched when the boundary reports `SESSION_EXPIRED` (absolute 12-hour expiry, while unlocked or locked).

- [ ] **TC-SX-01 [P0] · Expired while active**
  - **Does:** advance the clock past the 12-hour session age (see §17 for the practical limits), then perform any protected operation.
  - **Expect:** the session-expired panel with a single sign-in action; unlock is not offered; the store is cleared.
  - **Edges:** Back does not restore protected content.

- [ ] **TC-SX-02 [P0] · Expired while locked**
  - **Does:** lock, then let the session expire.
  - **Expect:** the expired panel replaces the lock overlay (sign-in only, no unlock).

- [ ] **TC-SX-03 [P1] · Expired while offline**
  - **Does:** with the dev panel OFFLINE (§2), let the local 12-hour presentation timer pass (or see §17); the panel renders even when the boundary is unreachable.
  - **Expect:** the panel is shown; the boundary remains authoritative; the session is not force-logged-out before expiry.

- [ ] **TC-SX-04 [P1] · Accessibility**
  - **Does:** inspect the panel with keyboard + screen reader.
  - **Expect:** focus moves to the heading, a single polite announcement, one button, no motion dependency.

## 12. Suspended / revoked / authorization denials

- [ ] **TC-RV-01 [P0] · Suspended/revoked account cannot sign in**
  - **Does:** sign in as `suspended@…` or `revoked@…`.
  - **Expect:** the generic invalid-credentials outcome (same as TC-SI-06), not a status hint.

- [ ] **TC-RV-02 [P0] · Workspace-scoped denial**
  - **Does:** sign in as `pending-owner@phase00.example.test` (workspace onboarding `PENDING`) and attempt a workspace operation.
  - **Expect:** a generic denied panel on the current surface driven only by the typed code (`FORBIDDEN`/`CONFLICT`); the session is retained, there is no automatic redirect, one exit returns to `/console`, and there is no submit/retry implying a new decision.
  - **Edges:** the copy names no cause (cross-workspace, privilege, pending workspace, last owner).

- [ ] **TC-RV-03 [P1] · Identity-level revocation**
  - **Does:** while signed in, get the session revoked (see §17: no UI control).
  - **Expect:** store cleared and sign-in shown; never unlock.

- [ ] **TC-RV-04 [P1] · Distinguish from expiry**
  - **Does:** compare the denied panel and the session-expired panel.
  - **Expect:** different copy and actions; neither is shown for the other's code; the invalid-proof case is different again.

- [ ] **TC-RV-05 [P1] · Accessibility**
  - **Does:** keyboard + screen reader on the denied panel.
  - **Expect:** focus on the heading, one announcement, no cause inference, reduced motion respected.

## 13. Offline (`SERVICE_UNAVAILABLE`)

Simulate it with the dev testing panel's OFFLINE toggle (§2, TC-DP-02). It affects the Phase 00 auth mock only. Expect:

- [ ] **TC-OF-01 [P0] · Active session retained**
  - **Does:** with an ACTIVE session, toggle OFFLINE in the dev panel.
  - **Expect:** no logout and no lock; the session stays until normal expiry.

- [ ] **TC-OF-02 [P0] · Fresh sign-in blocked**
  - **Does:** signed out and OFFLINE, try to sign in.
  - **Expect:** an unavailable outcome; no local password verification or fallback; no session.

- [ ] **TC-OF-03 [P0] · Unlock blocked**
  - **Does:** locked and OFFLINE, try to unlock.
  - **Expect:** stays locked with unavailable copy.

- [ ] **TC-OF-04 [P1] · Per-operation outcome**
  - **Does:** trigger a protected operation that needs a live check while OFFLINE.
  - **Expect:** an inline unavailable outcome tied to the triggering control, announced once without implying success; the retained session is unchanged.

- [ ] **TC-OF-05 [P1] · Retry is idempotent**
  - **Does:** toggle ONLINE and retry the same operation.
  - **Expect:** the same operation/idempotency key is re-submitted; it never unlocks or signs in from cached state.

## 14. Rate-limited outcomes

Reachable manually through repeated failures (mock policy: 5 failed sign-ins, 5 failed unlocks, 5 failed TOTP codes, 3 reset requests per window).

- [ ] **TC-RL-01 [P0] · Sign-in cooldown**
  - **Does:** fail sign-in 5 times.
  - **Expect:** generic cooldown copy honoring `retryAfterSeconds`; submit disabled until the countdown elapses; the countdown is not announced every second.

- [ ] **TC-RL-02 [P1] · Missing `retryAfterSeconds`**
  - **Does:** observe a rate-limited outcome without the field (fallback is 60 s).
  - **Expect:** the 60-second fallback countdown, no crash.

- [ ] **TC-RL-03 [P0] · Unlock escalation**
  - **Does:** get rate-limited during unlock.
  - **Expect:** lands on sign-in (escalated), never unlocks.

- [ ] **TC-RL-04 [P1] · TOTP rate limit**
  - **Does:** exhaust the TOTP attempts on the MFA screen.
  - **Expect:** the documented escalation (sign-in with cooldown), no infinite retry.

- [ ] **TC-RL-05 [P1] · Accessibility**
  - **Does:** screen reader on the cooldown surface.
  - **Expect:** announced once; ticking seconds are not announced.

## 15. Unavailable service on protected operations

- [ ] **TC-US-01 [P0] · Retryable protected-operation outcome**
  - **Does:** cause a protected operation to fail with `SERVICE_UNAVAILABLE` (dev panel OFFLINE, §2).
  - **Expect:** a retryable unavailable overlay/outcome; the retained session is not cleared, locked or promoted; no cached success.
  - **Edges:** retry re-submits the same operation with the same idempotency key.

- [ ] **TC-US-02 [P1] · Duplicate retry**
  - **Does:** click retry twice quickly.
  - **Expect:** only one retry in flight.

- [ ] **TC-US-03 [P1] · Terminal outcomes delegate**
  - **Does:** provoke `SESSION_EXPIRED`, `SESSION_REVOKED` or `UNAUTHENTICATED` on the same path.
  - **Expect:** they show the §3.7 / §3.8 outcomes; the unavailable panel does not swallow them.

## 16. Cross-cutting checks

- [ ] **TC-X-01 [P0] · Keyboard-only pass**
  - **Does:** walk every Phase 00 screen with Tab/Shift+Tab/Enter/Escape only.
  - **Expect:** all controls reachable, visible focus, no keyboard trap (except the intentional modal traps, which keep Tab inside and restore focus on close).

- [ ] **TC-X-02 [P0] · Screen-reader pass**
  - **Does:** walk sign-in, MFA, activation, bootstrap, reset, lock, expired/denied/unavailable panels.
  - **Expect:** state changes announced once (no double announcement from the dialog label), errors associated with their fields, no announcement per countdown second.

- [ ] **TC-X-03 [P1] · Reduced motion**
  - **Does:** enable reduced motion.
  - **Expect:** no non-essential animation; screens remain usable.

- [ ] **TC-X-04 [P1] · Responsive layout**
  - **Does:** 360 px, 768 px, 1280 px.
  - **Expect:** mobile-first stacking, no horizontal scroll, controls remain usable.

- [ ] **TC-X-05 [P1] · Density**
  - **Does:** switch loose/compact in Settings.
  - **Expect:** both render correctly on every Phase 00 surface.

- [ ] **TC-X-06 [P1] · Localization**
  - **Does:** switch en/id.
  - **Expect:** all Phase 00 copy is translated (no hard-coded English, no empty keys); counts/formatting stay locale-aware.

- [ ] **TC-X-07 [P0] · No local inference**
  - **Does:** after sign-out, inspect `sessionStorage`/`localStorage`; try reloading with a copied old session id.
  - **Expect:** nothing grants access: the persisted id is only a lookup key and an expired/unknown one lands on sign-in. Cached grants/route state never authorize.

- [ ] **TC-X-08 [P1] · Account/workspace switch**
  - **Does:** sign out and in as a different account (e.g. OWNER → harbor OWNER).
  - **Expect:** no previous user's data or overlays are visible in the new context; unsaved work in a feature surface asks before discarding.

- [ ] **TC-X-09 [P1] · Overlay precedence**
  - **Does:** provoke overlapping states (locked + expired, unavailable + denied).
  - **Expect:** the terminal outcome wins (expired/denied over lock/unavailable); no two competing dialogs fight for focus.

## 17. Not manually reachable (covered by automation)

The dev app exposes no controls for these; do not mark them as manual passes. They are covered by the Vitest suites (see the branch summaries on the task board).

| State | Why manual is impractical | Covered by |
| --- | --- | --- |
| 12-hour absolute expiry | requires waiting or changing the OS clock (the mock reads the system clock); changing the clock is invasive | session-expired panel spec, lock/bootstrap expiry tests |
| Idle 15-minute lock | too slow to observe manually | idle-lock spec |
| Identity-level revocation / suspension mid-session | no UI operation revokes the session | denied-outcome panel spec, bootstrap/lock/password revocation tests |
| Cross-workspace / privilege / last-owner denials | the Phase 00 UI has no in-place workspace switcher or owner-management screen | page denial tables in the F-series specs |
| Invitation reissue rate limit | no Phase 00 invitation-reissue surface exists | boundary conformance tests |
| TOTP challenge expiry | 10-minute mock challenge TTL | admin-MFA specs |

Optional advanced technique (only if you want to force a time state): sign in, then move the
OS clock forward past 12 hours and perform an operation. Restore the clock afterwards and
reset the mock state (clear site data) before further testing.

## 18. Sign-off record

| Field | Value |
| --- | --- |
| Tester | |
| Date | |
| Branch / commit under test | |
| `pnpm verify` result | |
| Dev panel checked (TC-DP-01–04) | |
| P0 cases passed | / |
| P1 cases passed / attempted | / |
| Open deviations (with case ids) | |
| Decision (`APPROVED` / `CHANGES_REQUESTED`) | |

> Reminder: the Phase 00 exit criteria also require the project owner's end-to-end Auth approval.
> A `CHANGES_REQUESTED` here goes back to the team as a fix task, not directly to a merge.
