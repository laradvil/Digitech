# Phase 22 — Glass View for the Shell Top Bar

Add a per-user **Glass View** preference under Settings → UI/UX, then use it to
apply a subtle glass surface to the authenticated shell top bar. The effect is
independent of scroll position. Keep the treatment consistent with the
existing cyberpunk terminal design and Material control behavior. The top bar
is the initial application; keep the preference extensible so future phases
can add other shell surfaces without changing its user-facing setting.

## Candidate Tasks

- [x] Add a persisted per-user **Glass View** setting to Settings → UI/UX using
      the existing preference storage and localization patterns, including a
      default and migration behavior consistent with existing user preferences.
- [x] Add a reusable directive in `libs/console/ui` that applies the glass
      treatment from an enabled input, keeping preference persistence outside the
      UI primitive so future shell surfaces can reuse it.
- [x] When **Glass View** is enabled, apply a restrained backdrop blur and
      translucent token-based surface to the shell top bar at all scroll positions;
      keep the top bar clear when disabled.
- [x] Pair the glass surface with a subtle aurora backdrop using the active
      primary and accent color tokens; keep it within the **Glass View** setting.
- [x] Preserve text and icon contrast across light/dark themes and semantic
      accent choices; provide a solid-surface fallback when backdrop filtering is
      unavailable.
- [x] Keep the treatment stable through route transitions and mobile/desktop
      navigation modes without changing the profile trigger.
- [x] Respect reduced-motion preferences and avoid unnecessary animation or
      change detection work.
- [x] Keep the preference extensible for later use on other shell surfaces;
      defer those additional applications to future phase tasks.
- [x] Verify the effect on mobile, tablet, and desktop with both density modes
      and report local build, lint, test, and visual checks. Current-source console
      development build passed (33/33 Nx tasks); targeted lint, typecheck, and
      schema tests passed. Fresh-build browser checks covered desktop, tablet, and
      mobile; light/dark themes; loose/compact density; accessible toggle labeling;
      enable/disable behavior; and persisted state across reload. No E2E runner is
      configured in this workspace (`e2eTestRunner: none`).

## Exit Criteria

- Users can control the persistent top bar glass effect through their
  persisted **Glass View** preference, with no loss of readability, focus
  visibility, or navigation behavior at any scroll position.

## Completion Record

- Completed 2026-12-08 after targeted local verification and fresh-build visual
  inspection. Phase 21 administration and settings consistency work was
  subsequently completed and verified.
