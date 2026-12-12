# Phase 1 — Foundation, Tokens, Motion & Content Model

Establish the architectural, visual, and data foundations for `@app/landing` so
every subsequent brick matches the dark-first editorial look, fluid typography,
and smooth motion of `https://getspot.live/` while respecting the Project Posisu
monorepo rules.

## Candidate Tasks

- [x] Audit Nx project tags and module boundaries in
      `tools/eslint/boundaries.mjs` and `libs/landing/*/project.json`: add explicit
      `scope:landing` (`onlyDependOnLibsWithTags: ['scope:landing', 'scope:shared']`)
      and `surface:landing` tags across `libs/landing/ui`, `libs/landing/data-access`,
      `libs/landing/feature/home`, and `libs/landing/feature/about` so landing never
      leaks into `scope:console`.
- [x] Configure `apps/landing/src/index.html` and `apps/landing/src/styles.css`
      for a black (`#000`) first-paint canvas without hydration flash, SEO/OpenGraph
      meta tags, dark color-scheme default for the landing canvas, and optional
      `Material Symbols Outlined` + `Inter` font links alongside `Google Sans`,
      `Space Grotesk`, and `JetBrains Mono`.
- [x] Extend `apps/landing/src/tw4.css` (and reusable landing typography/surface
      tokens in `libs/landing/ui`) with the `getspot.live` fluid editorial type scale
      using Tailwind v4 `@utility` rules:
  - `type-landing-h1`: `clamp(110px, 22vw, 360px)`, `line-height: 0.85`,
    `letter-spacing: -0.045em`, `font-weight: 900`
  - `type-landing-h2`: `clamp(32px, 6vw, 96px)`, `line-height: 0.95`,
    `letter-spacing: -0.02em`, `font-weight: 700`
  - `type-landing-headline`: `clamp(32px, 4.4vw, 72px)`, `line-height: 1.04`,
    `letter-spacing: -0.02em`, `font-weight: 500`
  - `type-landing-h3`: `clamp(20px, 2vw, 28px)`, `line-height: 1.2`,
    `letter-spacing: -0.01em`, `font-weight: 500`
  - `type-landing-p`: `clamp(15px, 1.25vw, 20px)`, `line-height: 1.45`,
    `font-weight: 400`
- [x] Define landing showcase color tokens in `libs/landing/ui` (consuming
      `--pos-sys-*` where applicable and defining showcase palette tokens for the
      reference accent surfaces: primary CTA `#FF5A1F` / `--pos-sys-sange`, solo
      yellow `#FFD84D`, friends mint `#55EFC4`/`#86EFAC`, everyone blue `#60A5FA`,
      journal violet `#A78BFA`, pink `#F9A8D4`, surface `#000000`, soft white
      `#EDEEEF`).
- [x] Create `LandingSmoothScrollService` (powered by `lenis` already installed in
      `package.json`) and `LandingRevealDirective` (`IntersectionObserver` +
      masked `[data-title-line]` / `copy-in` reveal) in `libs/landing/ui`, strictly
      no-oping when `prefers-reduced-motion: reduce` is active.
- [x] Add an optional subtle `LandingGrainOverlay` component in `libs/landing/ui`
      (using `grain-shift` keyframes) and evaluate pairing with `CyberGridBg` from
      `@lib/shared-ui` at ultra-low opacity for subtle Posisu depth without
      cluttering the `#000` canvas.
- [x] Build the Zod-validated content domain and typed data-access layer in
      `libs/landing/data-access` (`LandingContentSchema`, `HeroStorySchema`,
      `HowItWorksStepSchema`, `HighlightSlideSchema`, `UseCaseItemSchema`,
      `JournalPostSchema`, `FaqItemSchema`, `LandingNavSchema`) with `safeParse()`
      validation and clean signal-based accessors.
- [x] Configure `apps/landing/src/app/app.config.ts` with
      `provideRouter(..., withComponentInputBinding(), withViewTransitions(), withInMemoryScrolling({ anchorScrolling: 'enabled', scrollPositionRestoration: 'enabled' }))`
      and `provideHttpClient()`.

## Exit Criteria

- `apps/landing` compiles cleanly with Tailwind v4 utilities, editorial type
  utilities, Lenis smooth scroll, and Zod-backed content models in
  `libs/landing/data-access`.
- Module boundary constraints pass with zero cross-contamination between
  `surface:landing` and `surface:console`.
