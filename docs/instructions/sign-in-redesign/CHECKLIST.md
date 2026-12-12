# Sign-in Experience Redesign Checklist

This checklist tracks the work in the
[Sign-in Experience Redesign Roadmap](./ROADMAP.md). The items start unchecked.
The local developer owns verification, and completion status must follow
[CONTRACT.md](../CONTRACT.md).

## Phase 1: Separate authentication flows

- [ ] Map existing sign-in, activation, unlock, guard, and return-route behavior.
- [ ] Add dedicated routed components for sign-in, activation, and locked-session unlock.
- [ ] Keep each component's form state, validation, submission, and errors scoped
  to its own authentication flow.
- [ ] Keep route guards aligned with signed-out, activation, and locked-session
  states.
- [ ] Correct the `isActive` signal read in post-auth navigation.
- [ ] Preserve authorized landing-route behavior after sign-in and activation.
- [ ] Preserve remembered-route behavior after unlock.

## Phase 2: Build the new sign-in experience

- [ ] Create the macOS-inspired sign-in composition with Posisu cyberpunk accents.
- [ ] Apply Steam Big Picture mode's generous, touch-friendly density.
- [ ] Verify responsive mobile, tablet, and desktop layouts.
- [ ] Keep the sign-in surface focused on identifier, PIN, submission, and auth
  feedback.
- [ ] Remove globe and lock-screen widgets from the signed-out sign-in route.
- [ ] Preserve Material control semantics, visible keyboard focus, and reduced
  motion support.
- [ ] Support loose and compact density with Tailwind v4 utilities and existing
  design tokens.
- [ ] Apply cached theme mode, density, and accent preferences on auth routes;
  verify `system` mode follows OS theme changes.

## Phase 3: Isolate account activation

- [ ] Show **Activate account** as a small, accessible text action on sign-in.
- [ ] Navigate that action to the dedicated activation route/component.
- [ ] Move activation code and PIN enrollment state, validation, submit, loading,
  and error handling into the activation component.
- [ ] Provide a clear route back to sign-in.
- [ ] Navigate successful activation to the authorized console landing route.

## Phase 4: Isolate locked-session unlock

- [ ] Move same-user PIN reauthentication into the dedicated unlock component.
- [ ] Keep active-account identity and sign-out behavior on the unlock screen.
- [ ] Keep lock-screen globe animation and authorized widgets exclusive to the
  locked-session route.
- [ ] Return to the remembered route after unlock when it is still valid.
- [ ] Fall back to the authorized landing route when there is no valid remembered
  route.

## Phase 5: Local verification and completion

- [ ] Local developer reports passing build.
- [ ] Local developer reports passing lint.
- [ ] Local developer reports passing tests.
- [ ] Local developer verifies sign-in success and failure behavior.
- [ ] Local developer verifies activation success, invalid input, and return to
  sign-in.
- [ ] Local developer verifies unlock success, invalid PIN, sign-out, and route
  restoration.
- [ ] Local developer verifies reload behavior for signed-out, unlocked, and
  locked sessions.
- [ ] Mark applicable items complete only after the developer reports all
  required checks pass.
