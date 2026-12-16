# Checklist: Phase 16 — Persist Unlocked Sessions and Reset Lock Timeout on Reload

The mock auth repository currently remembers a user ID and restores every
remembered user as locked, even when the user had left the console unlocked.
The terminal shell's inactivity timestamp is already in memory, so it starts
fresh when the shell is recreated after reload. Preserve the last explicit
screen-lock state while keeping timeout tracking ephemeral.

## Session state contract

- A browser reload with a remembered, valid, unlocked mock session restores the
  same user without opening `/signin:lock`.
- Manual lock and inactivity timeout persist a locked state. Reloading either
  locked state opens `/signin:lock` for the same user.
- A successful PIN reauthentication persists the unlocked state before the
  terminal resumes.
- Sign-out, account suspension, PIN reset, membership revocation, and other
  session invalidation clear both remembered identity and persisted lock state.
- Existing storage containing only a remembered user ID restores as unlocked,
  so the former always-lock-on-reload behavior does not recur during migration.
- The inactivity timestamp is never persisted. Every reload starts a new full
  timeout window when the terminal shell is created. A signed-out session has
  no active inactivity timer.
- `initialUserId` with no remembered identity continues to start unlocked.
  `persistUser: false` continues to avoid session persistence.

## Implementation tasks

- [x] Trace and document the current mock auth persistence, lock transitions,
      route guard behavior, and shell inactivity timer.
- [x] Persist a validated unlocked/locked state alongside the remembered mock
      identity, preserving compatibility with legacy ID-only storage.
- [x] Restore the saved state during mock auth initialization after verifying
      the user is active and still authorized.
- [x] Persist locked state on manual and inactivity locks; persist unlocked
      state on successful reauthentication; clear both values on sign-out and
      invalidation.
- [x] Keep inactivity timing in memory and confirm a reload starts its timeout
      window from the newly created shell.
- [x] Tie the timeout interval and activity listeners to the shell lifecycle so
      leaving the terminal for a lock/sign-in route cannot leave stale timers.
- [x] Treat edits and other active interactions as activity, including form
      `input` events, keyboard, pointer/touch, focus, and scroll events.
- [x] Register passive activity listeners outside Angular change detection;
      they only update the in-memory activity timestamp.
- [x] Recheck the session lock state after asynchronous preference reads and
      use one lock-navigation path so concurrent timer callbacks cannot start
      competing route transitions.
- [x] Update auth persistence unit coverage, the authentication guide,
      session-lock flowchart, and active product documentation.

## Verification and exit criteria

- [x] Confirm reload preserves an unlocked session without requesting a PIN.
- [x] Confirm manual lock and timeout lock survive reload as locked sessions,
      then a valid PIN resumes the same user.
- [x] Confirm an unlocked reload receives a fresh full inactivity window,
      legacy ID-only sessions restore unlocked, and `persistUser: false` remains
      non-persistent.
- [x] Confirm continuous product-form edits reset the timeout, idle timeout
      starts one navigation to `/signin:lock`, and the console has no skipped-view-
      transition `AbortError` from duplicate lock navigation.
- [x] Confirm locking destroys the old shell timer and unlocking creates only
      one active timeout interval.
- [x] Have the local developer run targeted build, lint, tests, and console
      E2E checks and report passing results. Do not archive this phase before that
      report.

**Verification:** The local developer reported passing build, lint, unit tests, and console E2E checks.
