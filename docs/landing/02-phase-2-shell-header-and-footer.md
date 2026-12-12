# Phase 2 — Floating Pill Navbar, Footer & Route Chrome

Build the signature floating pill header and two-tier editorial footer from
`https://getspot.live/`, plus the lazy route shell in `apps/landing` so anchor
navigation, subpages, and language switching work from day one.

## Candidate Tasks

- [x] Build `LandingPillNavbar` in `libs/landing/ui`:
  - Fixed centered wrapper (`fixed top-4 md:top-6 inset-x-0 z-50 flex justify-center px-4 pointer-events-none`)
    containing a `pointer-events-auto` dark pill (`rounded-full bg-black p-1.5`)
    with hairline ring shadow (`0 8px 30px rgba(0,0,0,0.5), 0 0 0 1px rgba(255,255,255,0.12)`).
  - Left circular eye/emblem anchor linking to `#top` (`aria-label` back-to-top,
    reusable `LandingEyeGlyph` component with subtle pointer-tracking pupil).
  - Center anchor links (`How it works`, `Features`, `FAQ`) implementing the
    exact dual-stack vertical slide-up hover effect (`overflow-hidden` container
    where primary text translates `-100%` and duplicate absolute text slides up
    from `top-full` with `cubic-bezier(0.16, 1, 0.3, 1)`).
  - Compact language pill button (`EN` / `ID` + chevron) using `@pos/popover`
    (`PosPopoverDirective` from `@pos/popover`) or Angular Material menu to
    switch active locale cleanly with keyboard navigation and `Escape` close.
  - Right high-contrast primary CTA pill (`#FF5A1F`, black ink, rounded-full)
    that adapts cleanly on `<390px` mobile screens without wrapping or
    overflowing.
- [x] Build `LandingFooter` in `libs/landing/ui`:
  - Top hairline divider (`border-t border-white/10`), responsive padding
    (`pt-10 md:pt-12 pb-28 md:pb-10 px-6 md:px-12`).
  - Top row: copyright/brand mark + `nav[aria-label]` links (`Use cases`,
    `Journal`, `Privacy`, `Support`, `Feedback`, and optional `Preferences`
    dialog trigger) using the animated underline sweep
    (`after:origin-right after:scale-x-0 hover:after:origin-left hover:after:scale-x-100`).
  - Bottom row: uppercase tracked language links/buttons (`tracking-[0.18em]`)
    marking the active language with `aria-current="page"` and full contrast.
- [x] Create the landing layout shell in `apps/landing/src/app/app.ts` combining
      `LandingPillNavbar`, `<router-outlet />`, and `LandingFooter`, with skip-to-content
      keyboard link (`sr-only focus:not-sr-only`).
- [x] Register lazy routes in `apps/landing/src/app/app.routes.ts` for `/`
      (`@lib/landing-feature-home`), `/about` (`@lib/landing-feature-about`), and
      placeholder lazy routes for `/use-cases`, `/journal`, `/journal/:slug`,
      `/support`, and `/privacy` (to be fleshed out in Phase 8), with wildcard
      fallback to `/`.

## Exit Criteria

- Floating pill header remains centered, legible, and interactive across mobile
  (`390px`), tablet (`800px`), and desktop (`1440px`) viewports with zero
  horizontal overflow.
- All header anchors smoothly scroll to sections on `/` and navigate back to `/`
  before scrolling when clicked from secondary routes.
- Footer links, underline sweeps, and language switcher controls pass keyboard
  tab order and visible focus checks.
