# Phase 3 — Hero Wordmark, Eye Tracker, Live Story Stage & Statement

Implement the signature above-the-fold experience of `https://getspot.live/`:
the monumental display wordmark with an interactive eye glyph in the center,
animated tagline and CTA, the dual-persona live split stage, and the oversized
editorial statement section below it.

## Candidate Tasks

- [x] Build `LandingEyeGlyph` in `libs/landing/ui`:
  - Configurable size (`28px` for navbar, responsive `clamp` up to `240px` for
    hero wordmark).
  - High-contrast off-white sclera (`#EDEEEF`) and `#000` pupil that tracks
    pointer position across the viewport (throttled via `requestAnimationFrame`
    and clamped inside circular bounds), pops in on first visit, blinks on
    interval, and reacts with a playful "boop!" squish/blink on click/tap.
  - Respects `prefers-reduced-motion: reduce` by centering the pupil cleanly and
    disabling idle blink/pop animations.
- [x] Build `LandingHero` in `libs/landing/ui` (consumed by `libs/landing/feature/home`):
  - Accessible `h1.sr-only` + visual `div[aria-hidden="true"]` giant wordmark
    (`type-landing-h1`) embedding `LandingEyeGlyph` inline between masked letters
    with staggered slide-up entrance.
  - Centered tagline (`type-landing-headline`, e.g., `The internet. Together.`
    or Posisu equivalent) with subtle 3D perspective flip-in on the first phrase.
  - Subtitle (`max-w-[44ch] text-balance text-white/75`) + pill CTA button
    (`#FF5A1F` or primary accent pill with dual-line label + subtitle) + subtle
    availability note underneath.
- [x] Build `LandingHeroStoryStage` in `libs/landing/ui`:
  - Two-column desktop / stacked mobile stage (`grid-cols-1 md:grid-cols-2 gap-8`)
    representing two connected users/screens (modeled after `Ben, at home` and
    `Jane, at work`).
  - Left card: simulated browser/shop or terminal screen featuring real mini-UI
    cards (e.g., playful illustrated items or live POS cards), animated remote
    cursor moving to an item, dropping a live comment/tag bubble, and
    triggering a friend notification.
  - Right card: second user's viewport receiving the live notification toast,
    opening the shared view, and landing on the synchronized page where both
    named cursors (`B` / `J`) interact in real time.
  - Provide a single accessible `role="img"` + `aria-label` summary for the
    stage, a replay/pause toggle for accessibility, and a static composed frame
    when `prefers-reduced-motion` is enabled.
- [x] Implement the Editorial Statement section immediately below the hero
      (`pt-16 md:pt-28 pb-20 md:pb-40`) with oversized `type-landing-headline`
      copy, interactive colored pill/mark highlights on key verbs, and scroll-triggered
      masked line reveals.

## Exit Criteria

- Above-the-fold layout frames the giant wordmark, tagline, CTA, and top edge of
  the live story stage cleanly on desktop (`1440×900`) and mobile (`390×844`).
- Pointer eye tracking runs smoothly at 60fps without layout thrashing and
  cleans up listeners on destroy.
- Hero story stage animates continuously in a clear narrative loop on standard
  motion and degrades cleanly under `prefers-reduced-motion`.
