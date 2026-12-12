# Sign-in Experience Redesign Roadmap

## Purpose and Authority

This roadmap defines the focused redesign of sign-in, account activation, and
locked-session unlock. For this work, this roadmap and its companion
[checklist](./CHECKLIST.md) are the task plan. Follow the binding requirements
in [CONTRACT.md](../CONTRACT.md); this roadmap does not replace or amend that
contract.

The existing product description and broader development checklist are outside
the scope of this focused plan.

## Target Experience

### Sign in

- Give signed-out users a dedicated, polished sign-in screen with a macOS
  inspired composition and Project Posisu cyberpunk accents.
- Preserve Steam Big Picture mode's generous, touch-friendly density while
  supporting mobile, tablet, and desktop layouts.
- Apply the saved cached appearance preferences; `system` mode follows OS theme
  changes, and the screen uses the saved density and accent settings.
- Keep the sign-in form focused on identifier and PIN entry, validation,
  loading, and authentication feedback.
- Do not show the globe or authenticated lock-screen widgets on sign-in.
- Show **Activate account** as a small, clearly visible text action. Activating
  it navigates to a separate activation route and component.

### Account activation

- Give activation its own routed component and dedicated state/submit logic.
- Keep activation inputs and validation out of the sign-in component.
- On successful activation, use the established authenticated landing-route
  behavior.

### Locked session

- Keep locked-session unlock in its own routed component with dedicated
  reauthentication logic.
- Show the active account identity and request that account's PIN.
- Keep sign-out available from the locked session.
- Lock-screen visuals such as the globe and authorized widgets belong only to
  this authenticated locked-session experience, never to signed-out sign-in.
- On successful reauthentication, return to the remembered console route when
  available, otherwise use the user's authorized landing route.

## Route and Component Boundaries

Use distinct route entries and components for these states:

| State | Route intent | Component responsibility |
| --- | --- | --- |
| Signed out | Existing sign-in route | Identifier/PIN sign-in only; link to activation |
| Account activation | Dedicated activation route reachable from sign-in | Activation code and PIN enrollment |
| Locked session | Existing locked-session route | Same-user PIN reauthentication and sign-out |

The exact activation URL should follow the repository's route conventions when
implementation begins. Route guards must continue to prevent signed-in users
from entering signed-out-only screens and to require reauthentication on the
locked-session route.

Components may reuse focused presentational primitives where that reduces
duplication, but each route owns its own authentication flow and form state.
Do not restore a single mode-switched component that branches between sign-in,
activation, and unlock behavior.

## Implementation Phases

### Phase 1: Separate authentication flows

Map the existing route guards and auth repository calls, then introduce
dedicated sign-in, activation, and unlock route components. Keep session and
return-route behavior intact. Correct the `isActive` signal read in the
post-auth navigation helper so successful authentication actually navigates.

### Phase 2: Build the new sign-in experience

Replace the signed-out page's lock-screen presentation with the macOS-inspired
cyberpunk sign-in design. Keep the surface focused, touch-friendly, responsive,
keyboard accessible, and compatible with loose and compact density. Exclude the
globe and lock-screen widgets.

### Phase 3: Isolate account activation

Move activation form state, validation, submission, and error handling into the
dedicated activation component. Connect the small **Activate account** action
to its route and provide a clear path back to sign-in.

### Phase 4: Isolate locked-session unlock

Move same-user PIN reauthentication, sign-out, unlock animation, and remembered
route handling into the unlock component. Retain the lock-screen-only globe and
authorized widgets here.

### Phase 5: Local verification and completion

The local developer runs the required build, lint, and test checks and performs
targeted sign-in, activation, unlock, reload, and route-return verification.
Only then may checklist items be marked complete, following
[CONTRACT.md](../CONTRACT.md).

## Design and Engineering Constraints

- Use Angular 22 standalone-component patterns and prefer signals/computed state.
- Use Angular Material for interactive controls and form fields, preserving its
  labels, validation, keyboard, focus, and screen-reader behavior.
- Use Tailwind CSS v4 utilities as the primary page styling mechanism. Do not
  introduce custom page or feature class names; keep non-utility CSS within the
  contract's allowed selectors, animations, and integration hooks.
- Use existing `--pos-*` and `--mat-sys-*` tokens and semantic accent roles.
- Preserve ripple, glow, cyberpunk accents, responsive behavior, visible focus,
  reduced-motion support, and loose/compact density compatibility.
- Keep authorization enforced by route guards and repositories as required by
  the contract; hidden controls are not an authorization boundary.
- Leave build, lint, and test execution to the local developer. Do not mark
  checklist work complete until the developer reports passing results.
