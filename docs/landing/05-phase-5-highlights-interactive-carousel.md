# Phase 5 — Highlights Multi-Slide Showcase (Solo, Friends, Everyone)

Replicate the `#highlights` centerpiece of `https://getspot.live/`: three
color-coded interactive feature slides (`Use it solo`, `Use it with friends`,
`Use it with everyone`), each combining a kinetic marquee eyebrow, interactive
auto-advancing pill buttons, concise copy, and a dedicated interactive visual
stage.

## Candidate Tasks

- [x] Build `LandingMarqueeEyebrow` in `libs/landing/ui`:
  - Accessible `h2.sr-only` heading paired with a full-width, overflowing
    uppercase marquee (`aria-hidden="true"`) rendered in each slide's signature
    color (`#FFD84D` yellow for Solo, `#55EFC4` / `#86EFAC` mint for Friends,
    `#60A5FA` sky blue for Everyone).
  - Seamless dual-track CSS marquee animation that pauses gracefully when
    `prefers-reduced-motion: reduce` is enabled (falling back to a clean static
    display eyebrow).
- [x] Build `LandingHighlightPills` in `libs/landing/ui`:
  - Wrap-friendly flex row of rounded-full pills (`min-h-[48px] px-4 text-[14px] font-semibold`)
    with `aria-pressed` state, inactive translucent surface
    (`rgba(255,255,255,0.08)`), active solid slide accent color + `#0a0a0a`
    ink, and an internal `pill-fill` (`scaleX(0 -> 1)`) progress bar that
    auto-advances through each slide's features until the user clicks or hovers
    a pill.
- [x] Build the 3 interactive highlight slides inside `LandingHighlightsSection`
      (`libs/landing/ui` + `libs/landing/feature/home`) using the responsive
      `lg:grid-cols-[2fr_3fr] xl:grid-cols-[1fr_2fr]` split layout and slide
      dot/tab indicator:
  - **Slide 0 — Use it solo (`#FFD84D`):**
    - Pills (`7`): `Highlight`, `Comment`, `Screenshot`, `Voice note`,
      `Emoji note`, `Draw`, `Save`.
    - Interactive stage: simulated article/product page where selecting each
      pill triggers a realistic live preview (e.g., `mark.spot-mark` text
      highlight sweep, pinned comment card powered by `@pos/popover` concepts,
      snap-frame flash for Screenshot, animated audio waveform badge for Voice
      note, floating sticker pin, freehand SVG stroke animation for Draw, and
      saved bookmark drawer).
  - **Slide 1 — Use it with friends (`#55EFC4` / `#86EFAC`):**
    - Pills (`6`): `Live cursors`, `Voice chat`, `Emoji reactions`,
      `Group chat`, `Cursor chat`, `Follow mode`.
    - Interactive stage: live multiplayer browser canvas demonstrating multiple
      named cursors gliding smoothly, push-to-talk `V` voice badge with active
      speaker rings, rising emoji confetti bursts, docked compact chat thread,
      inline cursor-attached speech bubble, and synchronized scroll-follow
      viewport indicator.
  - **Slide 2 — Use it with everyone (`#60A5FA`):**
    - Pills (`3`): `Public space`, `Your Spot`, `I know a spot`.
    - Interactive stage: interactive room-mode switcher toggling between an
      open public page crowd, a locked friends-only Spot, and curated public
      "spots" — optionally integrating `CyberGlobe` from `@lib/shared-ui` as a
      subtle ambient backdrop or interactive room-discovery visualization.
- [x] Add slide navigation dots (`data-dots`) and swipe/keyboard arrow navigation
      between slides on mobile and desktop, ensuring no nested scroll traps.

## Exit Criteria

- Every pill across all 3 slides (`7 + 6 + 3 = 16` interactive states) renders a
  distinct, convincing live visual preview inside the stage.
- Auto-advance timer pauses cleanly on user selection, focus, or
  `prefers-reduced-motion: reduce`, and cleans up timers via `DestroyRef`.
