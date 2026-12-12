# Sign-in Experience Redesign Checklist

This checklist tracks the work in the
[Sign-in Experience Redesign Roadmap](./ROADMAP.md). The local developer owns verification, and completion status follows
[CONTRACT.md](../CONTRACT.md).

## Phase 1: Separate authentication flows

- [x] Map existing sign-in, activation, unlock, guard, and return-route behavior.
- [x] Add dedicated routed components for sign-in, activation, and locked-session unlock.
- [x] Keep each component's form state, validation, submission, and errors scoped
  to its own authentication flow.
- [x] Keep route guards aligned with signed-out, activation, and locked-session
  states.
- [x] Correct the `isActive` signal read in post-auth navigation.
- [x] Preserve authorized landing-route behavior after sign-in and activation.
- [x] Preserve remembered-route behavior after unlock.

## Phase 2: Build the new sign-in experience

- [x] Create the macOS-inspired sign-in composition with Posisu cyberpunk accents.
- [x] Apply Steam Big Picture mode's generous, touch-friendly density.
- [x] Verify responsive mobile, tablet, and desktop layouts.
- [x] Keep the sign-in surface focused on identifier, PIN, submission, and auth
  feedback.
- [x] Remove globe and lock-screen widgets from the signed-out sign-in route.
- [x] Preserve Material control semantics, visible keyboard focus, and reduced
  motion support.
- [x] Support loose and compact density with Tailwind v4 utilities and existing
  design tokens.
- [x] Apply cached theme mode, density, and accent preferences on auth routes;
  verify `system` mode follows OS theme changes.

## Phase 3: Isolate account activation

- [x] Show **Activate account** as a small, accessible text action on sign-in.
- [x] Navigate that action to the dedicated activation route/component.
- [x] Move activation code and PIN enrollment state, validation, submit, loading,
  and error handling into the activation component.
- [x] Provide a clear route back to sign-in.
- [x] Navigate successful activation to the authorized console landing route.

## Phase 4: Isolate locked-session unlock

- [x] Move same-user PIN reauthentication into the dedicated unlock component.
- [x] Keep active-account identity and sign-out behavior on the unlock screen.
- [x] Keep lock-screen globe animation and authorized widgets exclusive to the
  locked-session route.
- [x] Return to the remembered route after unlock when it is still valid.
- [x] Fall back to the authorized landing route when there is no valid remembered
  route.

## Phase 5: Local verification and completion

- [x] Local developer reports passing build.
- [x] Local developer reports passing lint.
- [x] Local developer reports passing tests.
- [x] Local developer verifies sign-in success and failure behavior.
- [x] Local developer verifies activation success, invalid input, and return to
  sign-in.
- [x] Local developer verifies unlock success, invalid PIN, sign-out, and route
  restoration.
- [x] Local developer verifies reload behavior for signed-out, unlocked, and
  locked sessions.
- [x] Mark applicable items complete only after the developer reports all
  required checks pass.
