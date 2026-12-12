# Phase 6 — Possibilities Sticky Visual & Progress Accordion

Replicate the `#use-cases` ("Possibilities") section of `https://getspot.live/`:
a marquee eyebrow and headline above a sticky two-column showcase where 7
expandable use cases drive a synchronized visual stage and vertical progress
indicator.

## Candidate Tasks

- [x] Build `LandingPossibilitiesSection` in `libs/landing/ui` (wired with data
      from `libs/landing/data-access` inside `libs/landing/feature/home`):
  - Top marquee eyebrow (`Possibilities`) using `LandingMarqueeEyebrow` +
    masked headline (`What can you do...`).
  - Two-column desktop layout (`lg:grid-cols-[5fr_7fr]` or `[7fr_5fr] gap-x-16`)
    with the interactive list on one side and a `lg:sticky lg:top-28` visual
    stage (`rounded-[28px] border border-white/10 overflow-hidden`) on the
    other.
- [x] Implement the 7 interactive use-case items (`Hang out anywhere`,
      `Shop it out together`, `Watch & react live`, `Voice chat on any page`,
      `Draw on anything together`, `Follow people through the internet`,
      `Study together`):
  - Each item renders a full-width `<button>` with `aria-expanded` and
    `aria-controls` plus a vertical left progress bar (`uc-progress`
    `scaleY(0 -> 1)`) when active.
  - Clicking, focusing, or auto-stepping an item smoothly expands its
    description paragraph and `Read more` link (`/use-cases#<slug>`) while
    cross-fading the visual stage.
  - On mobile/tablet (`< lg`), embed or keep the visual stage cleanly positioned
    above/inside the active item so users never have to scroll up and down to
    see what changed.
- [x] Build the 7 visual vignettes inside `LandingUseCaseVisualStage`
      (`libs/landing/ui`):
  - Dedicated lightweight SVG/HTML interactive scenes matching each use case
    (cozy multi-cursor hangout, synchronized shopping product reactions, live
    stream watch-party overlay + floating chat, `Hold V` voice waveform bar,
    annotated scribble overlay, tab-to-tab follow navigation trail, and
    highlighted research study notes).

## Exit Criteria

- Desktop sticky visual remains pinned smoothly inside the viewport while
  interacting with or stepping through all 7 items (compatible with Lenis
  smooth scroll).
- Vertical `uc-progress` bar animates cleanly on active selection and halts under
  `prefers-reduced-motion: reduce`.
- Keyboard `Enter`/`Space` and screen-reader `aria-expanded` states work on all
  7 accordion controls.
