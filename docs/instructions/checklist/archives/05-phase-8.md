# Checklist: Phase 8 — Quality and Workflow Verification

- [x] Complete lock-screen and mock-authentication session transitions
  - [x] Keep guest sessions locked at startup and reflect AuthRepo sign-out changes in the shell
  - [x] Keep a manually locked session covered until authentication and role-based navigation both succeed
  - [x] Require a selected mock user, clear stale selection after sign-out, and allow retry after failed transitions
  - [x] Label the public signed-out action "Login" and the active-session action "Return to register"
  - [x] Treat unlocking on the already-active workspace as a successful resume
  - [x] Prevent interaction with the protected shell while the lock screen is active
  - [x] Cover mock user persistence and shell lock-state transitions with focused tests
  - [x] Redirect unauthenticated deep links and root/unknown-route fallbacks to the public `/lock` screen

### Potential Follow-On — Public Authentication and In-Session Lock

The lock screen has two distinct modes. The public `/lock` route is for an
unauthenticated user to sign in or create an account. The in-session lock is
for an already signed-in cashier who steps away; it protects the active
session without signing that user out. Keep sign-out as a separate, explicit
transition back to public authentication.

The current mock user picker and manual shell lock establish the baseline.
Sign-up, idle-timeout locking, same-session resume behavior, and personalized
lock-screen widget settings are tracked in Phase 10. Phase 10 also covers
ADMIN/OWNER user management and PIN sign-in with same-user lock-screen
reauthentication; production identity-provider integration remains in Phases 11
and 12.

- [x] Model the public authentication and in-session lock as distinct states with explicit transitions and route behavior
- [x] Add mock sign-in and sign-up flows to the public `/lock` route, including validation, errors, and navigation to the role-appropriate workspace
- [x] Add manual and configurable inactivity-timeout locking without calling `AuthRepo.signOut()` or replacing the current user
- [x] Resume the same user, role, and active terminal session after unlock; keep account switching and sign-out as deliberate separate actions
- [x] Allow users to opt in to an active-orders widget, scoped to orders they are authorized to see
- [ ] Allow users to opt in to a daily session-performance widget with clearly defined metrics and day boundaries
- [x] Keep user-specific widgets hidden on the public unauthenticated screen and enforce authorization at the data boundary
- [ ] Test public sign-in/sign-up, manual and idle locking, session-preserving unlock, sign-out, widget preferences, privacy, and role access
- [ ] Map the completed mock authentication, session, and widget-preference contracts to Firebase only after the mock database flow is complete

- [x] Investigate and fix the reported product detail dialog opening issue in `ProductsPage.openProductForm`
- [x] Convert category create/edit into a dialog below the `lg` breakpoint, retaining the desktop inspector at `lg` and above
- [x] Preserve category form validation, save/delete behavior, focus handling, and accessible close/cancel behavior in the responsive dialog
- [x] Verify category create/edit interactions at mobile, tablet, and desktop breakpoints
- [ ] Add targeted route, store, repository, image, QRIS, theme, breakpoint, and role tests
- [ ] Add access regression coverage for cashier-owned order reads and writes across list, stats, detail, filters, and bulk operations; cover the confirmed ADMIN/OWNER and image-read policy decisions
- [x] Verify keyboard navigation, screen-reader labels, touch targets, focus restoration, and reduced motion
- [ ] Add end-to-end coverage for order status changes, product editing, category editing, image upload/crop/resize, and settings persistence
- [x] Verify unauthorized route access and unauthorized repository mutations
- [x] Verify mock persistence across reloads
- [x] Publish local `@app/console` build, affected lint/typecheck, and test results

**Exit criteria:** the active console routes, mock mutations, authorization matrix, image workflow, and critical QRIS workflow are covered locally.


