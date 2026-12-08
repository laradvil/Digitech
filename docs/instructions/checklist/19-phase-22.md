# Planned Phase 22 — Glass View for the Shell Top Bar

Add a per-user **Glass View** preference under Settings → UI/UX, then use it to
apply a subtle glass surface to the authenticated shell top bar. The effect is
independent of scroll position. Keep the treatment consistent with the
existing cyberpunk terminal design and Material control behavior. The top bar
is the initial application; keep the preference extensible so future phases
can add other shell surfaces without changing its user-facing setting.

## Candidate Tasks

- [ ] Add a persisted per-user **Glass View** setting to Settings → UI/UX using
  the existing preference storage and localization patterns, including a
  default and migration behavior consistent with existing user preferences.
- [ ] Add a reusable directive in `libs/console/ui` that applies the glass
  treatment from an enabled input, keeping preference persistence outside the
  UI primitive so future shell surfaces can reuse it.
- [ ] When **Glass View** is enabled, apply a restrained backdrop blur and
  translucent token-based surface to the shell top bar at all scroll positions;
  keep the top bar clear when disabled.
- [ ] Pair the glass surface with a subtle aurora backdrop using the active
  primary and accent color tokens; keep it within the **Glass View** setting.
- [ ] Preserve text and icon contrast across light/dark themes and semantic
  accent choices; provide a solid-surface fallback when backdrop filtering is
  unavailable.
- [ ] Keep the treatment stable through route transitions and mobile/desktop
  navigation modes without changing the profile trigger.
- [ ] Respect reduced-motion preferences and avoid unnecessary animation or
  change detection work.
- [ ] Keep the preference extensible for later use on other shell surfaces;
  defer those additional applications to future phase tasks.
- [ ] Verify the effect on mobile, tablet, and desktop with both density modes
  and report local build, lint, test, and visual checks.

## Exit Criteria

- Users can control the persistent top bar glass effect through their
  persisted **Glass View** preference, with no loss of readability, focus
  visibility, or navigation behavior at any scroll position.
