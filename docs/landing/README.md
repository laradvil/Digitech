# Project Posisu Landing Roadmap (`@app/landing`)

## Overview

This roadmap tracks the implementation and visual review of `@app/landing`
(`apps/landing` and `libs/landing/*`) against the structure, pacing, media
quality, and interactions of [getspot.live](https://getspot.live/), built on
Project Posisu's Angular 22, Tailwind CSS v4, and shared workspace foundations.

## Visual & Structural Reference (`https://getspot.live/`)

The reference was reviewed on 2026-12-09 at desktop (`1440×1000`) and mobile
(`390×844`), including homepage sections and linked use-case pages. Its visual
system has a black canvas, restrained white typography, one vivid orange
conversion color, and browser-page imagery that carries the product story:

1. **Floating header** — compact centered pill with the eye mark, three short
   anchor links, a language menu, and small orange install action.
2. **Hero** — very large centered wordmark with an eye as a letter, a short
   two-part tagline, one-line explanation, and a wide orange conversion pill.
   Two side-by-side browser windows begin at the bottom of the first viewport;
   they show shop and document pages, presence controls, chat, and cursors.
3. **Editorial statement** — sparse oversized copy following the hero media.
4. **How it works** — three tall equal cards in one desktop row. Each card has
   detailed browser or product imagery above short numbered copy. Mobile stacks
   the cards in a centered single column.
5. **Highlights** — three long showcases for solo, friends, and everyone. Each
   combines a colored eyebrow, pill controls, short changing copy, and a large
   browser-page scene. Desktop pairs text and media; mobile stacks them.
6. **Possibilities** — centered eyebrow and headline, then a desktop two-column
   section with media on the left and seven expandable items on the right.
   Mobile puts the active media above its item. `Read more` opens a dedicated
   use-case story page.
7. **Journal** — three desktop cards with detailed browser/video imagery above
   brightly colored text panels. Mobile uses a horizontal snap track. Cards
   open individual editorial pages.
8. **FAQ** — a narrow centered column with eight questions, one answer open by
   default, fine dividers, and links to support and privacy where relevant.
9. **Final conversion and footer** — spacious centered headline and explanation,
   oversized orange install action, community action, and a compact footer with
   use cases, journal, privacy, support, feedback, and language links.
10. **Motion details** — live cursor/name badges and chat reactions belong to
    page scenes; small eye, cursor, and scroll movements add life without
    replacing the product imagery.

### Current parity audit

The landing implementation has the main section names and broad interaction
types, but the visual review found gaps that need a corrective pass:

- Several scenes are schematic HTML/SVG mockups. The reference reads as complete
  browser pages with product imagery, browser chrome, and social UI; current
  mini-panels do not carry the same visual weight or detail.
- The possibilities section now places sticky media on the left and the story
  list on the right at desktop widths, with media first on mobile. Its spacing,
  visual detail, and responsive proportions still need local visual review.
- Use-case links now resolve to localized story pages with a hero, three-step
  explanation, FAQ, and related stories. Their scene imagery still needs the
  larger, topic-specific treatment used by the reference.
- Journal card artwork and article bodies are too schematic and short to match
  the reference's media-led cards and long-form readers.
- The FAQ now covers eight questions, and Support and Privacy explain the
  current mock console's setup and browser storage. Their editorial rhythm,
  visual weight, and localized content still need review against the reference.
- The current cursor layer follows one pointer when a trigger is hovered. The
  reference scenes show multiple named participants with separate positions
  and contextual reactions.
- Navbar and final primary actions still route to `/about`. The landing app has
  no console sign-in route, and the repository has no configured console URL;
  choose the deployment's canonical console destination before wiring those
  actions. The hero action currently anchors to How It Works.
- The priority hero `CyberGlobe` uses the Kaya theme token, a smaller default
  scale, wheel zoom over the globe, Shift+drag panning, non-blocking pointer
  controls, and a crisp aurora gradient for text readability.

Reference fidelity means matching layout, scale, spacing, media richness,
interaction pacing, and responsive composition. It does not mean claiming SPOT
capabilities for Posisu: copy and vignettes must remain accurate to the console.

## Existing Workspace Resources to Reuse

Before creating landing-specific components, build on what already exists in
this monorepo:

- **Application & Library Shells:**
  - `apps/landing/` (`@app/landing`, already configured with `tokens.css`,
    `accents.css`, `tw4.css`, `styles.css`, and `Google Sans` / `Space Grotesk`
    / `JetBrains Mono` fonts)
  - `libs/landing/feature/home`, `libs/landing/feature/about`,
    `libs/landing/ui`, `libs/landing/data-access`
- **Shared Styles (`libs/shared/styles/`):**
  - `tokens.css`, `accents.css`, `tw4-theme.css` (`--pos-*` tokens,
    `kaya`/`sange`/`yasha`/`radiance`/`dagon` semantic roles, `@utility` helpers)
  - `density.css`, `base.css`, `animations.css`, `cyber-effects.css`,
    `overlays.css`
- **Shared UI (`libs/shared/ui` & `@pos/popover`):**
  - `PosToneDirective`, `PosCyberSurfaceDirective`,
    `PosInteractiveCardDirective`, `PosCascadeItemDirective`
  - `CyberGlobe` (Three.js 3D globe — ideal for global/multiplayer visuals)
  - `CyberGridBg` (subtle perspective grid atmosphere)
  - `@pos/popover` (`PosPopoverDirective` for tooltips, cursor/comment threads,
    and language menus)
- **Installed Packages (`package.json`):**
  - `lenis` (`^1.3.30`) for smooth scrolling
  - `three` (`^0.187.0`) via `CyberGlobe` or lightweight canvas effects
  - `zod` (`^4.6.7`) for strict landing content & configuration schemas
  - `@angular/material` (`^22.2.7`) & `@angular/cdk` (`^22.2.7`)
  - `@jsverse/transloco` (`^8.4.0`) for `en` / `id` (and extensible) catalogs

## Binding Architecture & Styling Rules

All landing phases follow [CONTRACT.md](./CONTRACT.md) (plus the repository-wide
[instructions CONTRACT.md](../instructions/CONTRACT.md)) and
[boundaries.mjs](../../tools/eslint/boundaries.mjs):

- **Boundary Isolation:** `apps/landing` and `libs/landing/*` carry
  `surface:landing` / `scope:landing` tags and must never depend on
  `surface:console` / `scope:console`. Shared code lives in `libs/shared/*`.
- **Tailwind-First Pages & Features:** `libs/landing/feature/*` templates use
  Tailwind CSS v4 utility classes and `--pos-*` tokens. Do **not** add custom
  class names to pages or feature stylesheets.
- **Custom Components in `libs/landing/ui`:** Any bespoke visual primitives
  required for `getspot.live` parity (floating pill nav, interactive eye
  wordmark, marquee strip, live stage mockups, sticky use-case visualizer,
  buddy cursor overlay, accordion) live in `libs/landing/ui` with modern
  signal APIs (`input()`, `output()`, `model()`, `signal()`, `computed()`,
  `effect()`, `DestroyRef`). Scoped component CSS is used only for keyframes,
  pseudo-elements, or complex CSS interactions Tailwind utilities cannot
  express cleanly.
- **Accessibility & Reduced Motion:** Every scroll reveal, marquee, eye
  tracker, and buddy cursor must honor `prefers-reduced-motion: reduce`,
  maintain keyboard focus rings, and pass mobile (`390px`), tablet (`800px`),
  and desktop (`1440px`) checks without horizontal overflow.
- **Verification Ownership:** Leave build, lint, typecheck, and visual browser
  checks to the local developer; mark checklist items `[x]` only after the
  developer reports passing local verification.

## Phase Tracking

- [Phase 1: Foundation, Tokens, Motion & Content Model](./01-phase-1-foundation-and-tokens.md) — complete
- [Phase 2: Floating Pill Navbar, Footer & Route Chrome](./02-phase-2-shell-header-and-footer.md) — complete
- [Phase 3: Hero Wordmark, Eye Tracker, Live Story Stage & Statement](./03-phase-3-hero-and-statement.md) — implemented; fidelity rework in Phase 9
- [Phase 4: How It Works 3-Card Interactive Showcase](./04-phase-4-how-it-works-cards.md) — implemented; fidelity rework in Phase 9
- [Phase 5: Highlights Multi-Slide Showcase (Solo, Friends, Everyone)](./05-phase-5-highlights-interactive-carousel.md) — implemented; fidelity rework in Phase 9
- [Phase 6: Possibilities Sticky Visual & Progress Accordion](./06-phase-6-possibilities-sticky-accordion.md) — implemented; fidelity rework in Phase 9
- [Phase 7: Journal Cards, FAQ Accordion & Final CTA](./07-phase-7-journal-faq-and-cta.md) — implemented; fidelity rework in Phase 9
- [Phase 8: Live Buddy Cursors, Subpages, Localization & Parity QA](./08-phase-8-buddy-cursors-polish-and-parity-audit.md) — implementation and final QA in progress
- [Phase 9: Reference Fidelity Corrective Pass](./09-phase-9-reference-fidelity-correction.md) — active
- [Phase 10: Priority Hero Cyber Globe](./10-phase-10-priority-hero-cyber-globe.md) — complete
