# Phase 4 — How It Works 3-Card Interactive Showcase

Replicate the `#how-it-works` section of `https://getspot.live/`: a masked
centered headline followed by three tall `3:4` rounded-`[28px]` cards that
explain the 3-step onboarding flow through crisp looping micro-animations.

## Candidate Tasks

- [x] Build `LandingHowItWorksCard` in `libs/landing/ui`:
  - Aspect-locked `3:4` dark container (`rounded-[28px] bg-black border border-white/10 overflow-hidden flex flex-col`)
    reusing `PosInteractiveCardDirective` (from `@lib/shared-ui`) for subtle
    Steam-Big-Picture hover/focus lift without breaking the minimal `#000` card
    frame.
  - Fixed-height bottom copy area with consistent `min-height` alignment across
    all 3 cards (`1.`, `2.`, `3.` numbered `type-landing-h3` heading + balanced
    `type-landing-p` `text-white/70` description).
  - Top `flex-1 min-h-0` visual viewport hosting a bespoke animated micro-scene
    for each step.
- [x] Create the 3 step micro-scenes inside `libs/landing/ui` (pure HTML/CSS/SVG
      driven by signals/IntersectionObserver so they animate only while in viewport):
  - **Step 1 Scene (Install / Launch):** Simulated browser toolbar + extension
    puzzle/pin action or workspace launch badge snapping into place with a
    cursor click ripple and confirmation glow.
  - **Step 2 Scene (Copy Link & Invite):** Floating dark invite pill with
    one-click `Copy link` button morphing into `Copied!`, followed by a mini
    chat message bubble sliding in with the shared link card.
  - **Step 3 Scene (Appear Together):** Miniature live page wireframe where two
    colored named cursors (`Ben`, `Jane`) pop in, move in tandem, and drop
    floating emoji reactions (`🔥`, `👀`).
- [x] Compose the `#how-it-works` section in `libs/landing/feature/home` using
      Tailwind utilities (`max-w-[1240px] mx-auto grid grid-cols-1 lg:grid-cols-3 justify-items-center gap-6 md:gap-8`)
      with staggered `PosCascadeItemDirective` / scroll reveal entrance.

## Exit Criteria

- All three `3:4` cards align horizontally at equal heights on desktop (`lg`) and
  center cleanly at `w-[min(68vw,420px)]` on mobile/tablet.
- Micro-scenes pause automatically when scrolled off-screen or when
  `prefers-reduced-motion: reduce` is active, displaying a clear static frame.
