# Checklist: Phase 14 — Sign-in and Lock Routes

Replace the two lock-screen hosts with one routed screen. Today
`pos-console-feature-shell-lockscreen` is both the `/lock` page and an overlay
inside `shell.html`. `/lock` uses `guestOnlyGuard`, which sends any active user
back into the terminal, so a locked session can only be covered by that
overlay. Signed-out and locked sessions stay separate.

## Route contract

- `/signin` is signed out. `currentUser` is null, the remembered user ID is
  cleared, and the next sign-in requires a handle or email plus PIN.
- `/signin:lock` is the lock condition. The same user stays signed in, the
  active workspace stays selected, and the shell stays closed until that user's
  PIN succeeds.
- `/lock` is no longer a screen. Send a signed-out visit to `/signin`, a locked
  signed-in visit to `/signin:lock`, and an already unlocked visit to that
  user's landing route.

## Behavior that must survive the merge

- Public sign-in, pending-account activation, generic failure copy, PIN
  cooldown, and the development-only QA account menu stay on `/signin`.
- A locked session shows the same user's PIN only. It does not offer account
  switching. User-enabled `activeOrders` and `shiftSummary` widgets stay
  visible. Signed-out `/signin` keeps guest/device defaults and hides those
  widgets.
- Manual lock, the personal inactivity timeout, and a reload that restores a
  remembered user ID all open `/signin:lock`. The inactivity timer still does
  nothing while signed out. A configured `initialUserId` with no remembered ID
  still starts unlocked.
- Suspension, PIN reset, membership revocation, and grant changes still clear
  the session and leave the user on `/signin`.
- Unlocking resumes the terminal route that was open before the lock. A missing
  or non-terminal return route uses the capability landing route.
- Sign-out from the lock screen still requires no PIN. On a suspended New Order
  draft, canceling the discard confirmation keeps the user signed in and
  locked. The shell account-menu sign-out still clears the session before route
  deactivation is confirmed.
- Root and unknown routes may still enter `/terminal`. Guards must then send a
  signed-out session to `/signin` and a locked session to `/signin:lock`.

- [x] Add `/signin` and `/signin:lock` in `apps/console/src/app/app.routes.ts`, both loading the existing `ShellLockscreen`, and replace `/lock` with the redirects in the route contract. `/signin:lock` is one static path segment, not `/signin/:lock`.
- [x] Move manual and inactivity locks onto `AuthRepo.requiresReauthentication` before navigation. The shell-local `manuallyLocked` signal dies with `Shell`, and a locked route guard that only trusts that signal would bounce the user straight back into the terminal.
- [x] Remember the terminal return URL before entering `/signin:lock`. After a successful PIN, resume that URL. Do not resume `/signin` or `/signin:lock`.
- [x] Split the current `guestOnlyGuard` behavior. `/signin` admits only a signed-out session. `/signin:lock` admits only an active user whose session requires reauthentication. An unlocked active user hitting either route goes to the landing route. `roleGuard`, `anyAccessGuard`, and `globalAdminGuard` send a signed-out user to `/signin` and a locked user to `/signin:lock`.
- [x] Remove the `shell.html` lock overlay, its `inert` locks, and the shell effect that treats "no user" as "show the overlay and also go to `/lock`". `ShellLockscreen` is only the route component. While `/signin:lock` is open, the terminal shell is not mounted underneath it.
- [x] Point shell lock, shell sign-out, lock-screen sign-out, and no-accessible-destination sign-out at the new routes. Lock-screen sign-out must apply the New Order discard check against the remembered terminal URL, because the live URL will be `/signin:lock`.
- [x] Update route expectations that still assert `/lock`, including `terminal.routes.spec.ts`. Update the active product doc, authentication guide, sign-in, session-lock, and sign-out flowcharts, and the `/lock` pointer in `dev-checklist.md`. Leave archived checklists unchanged.
- [x] Confirm signed-out `/signin` has no attached user, locked `/signin:lock` still has the same user, unlock returns to the previous terminal route, reload restores a locked session, and New Order discard cancellation stays locked. Do not mark this phase complete until the local developer reports passing build, lint, and test checks.

**Depends on:** the shipped mock authentication and lock-screen behavior in [Phase 10](./07-phase-10.md)

**Exit criteria:** Signed-out and locked sessions are different route states of one lock screen. The shell no longer covers itself with a second copy. Unlocking, sign-out, activation, cooldown, widgets, and the New Order draft confirmation behave as they do now.


**Verification:** Local developer reported that build, lint, all tests, and E2E checks passed. Phase 14 is complete.
