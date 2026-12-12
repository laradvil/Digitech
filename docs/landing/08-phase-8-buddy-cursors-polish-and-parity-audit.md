# Phase 8 — Live Buddy Cursors, Subpages, Localization & Parity QA

Complete the landing interaction layer and secondary routes, wire all visible
copy for English and Indonesian, and prepare the app for the dedicated visual
fidelity pass in [Phase 9](./09-phase-9-reference-fidelity-correction.md).

## Candidate Tasks

- [ ] Build the desktop-only (`@media (pointer: fine)`) interactive cursor &
      buddy system in `libs/landing/ui`:
  - `LandingCursorZoneDirective` (`[posCursorZone]`): replaces/augments the
    pointer over marked sections (`#highlights` slides, `#faq`, `#download`,
    eye boop, CTA pills) with a smooth-lerped floating badge supporting
    `variant: 'emoji' | 'chat' | 'name'` with configurable accent `color` and
    `textColor`.
  - `LandingBuddyCursorsComponent` & `LandingBuddyTriggerDirective`
    (`[posBuddyTrigger]`): render two distinct, independently positioned
    personas (for example, Jane and Cristi) in the active story scene. Personas
    need their own movement, names, expressions, and contextual reactions;
    hovering one trigger must not make both cursors occupy the same point.
    Hide them on coarse pointers, outside the active scene, and when
    `prefers-reduced-motion: reduce` is active.
- Flesh out the secondary landing feature libraries and routes so every
  footer, possibility, and journal link resolves to a complete, cohesive page:
  - [x] `libs/landing/feature/use-cases` (`/use-cases`): index of the seven
        Posisu stories plus a route per slug (`/use-cases/:slug`). Each story has a
        feature-specific hero, three-step explanation, accurate FAQ, and related
        story links. Do not rely on fragment scrolling as the detail-page behavior.
  - [x] `libs/landing/feature/journal` (`/journal` & `/journal/:slug`): article index
        with media-led cards plus complete, editorially written articles, colored
        feature image/header, author/date/read-time metadata, and a back link.
  - [x] `libs/landing/feature/support` (`/support`): step-by-step installation/setup
        guide for the actual Posisu console and task-based troubleshooting.
  - [x] `libs/landing/feature/privacy` (`/privacy`): a detailed, accurate account
        of the data the Posisu app stores and processes, scoped to its real mock and
        provider behavior. Do not reuse SPOT's extension privacy claims.
  - [x] Update `libs/landing/feature/about` (`/about`) to share the same editorial
        tokens, layout rhythm, and localized content.
- [ ] Complete localization wiring in `apps/landing` and `libs/landing/data-access`
      (supporting `en` and `id` cleanly via `@jsverse/transloco` or reactive
      locale signals synced with the header/footer switchers and `document.documentElement.lang`).
      Translate visible text inside the live scenes, cursor messages, metadata,
      article bodies, support/privacy content, navigation labels, and accessibility
      names; no fallback English should remain on the Indonesian surface.
- [ ] Add `apps/landing/public/` assets (`favicon.ico`, SVG eye icon, OpenGraph
      preview image, manifest) and verify pre-paint `<head>` metadata.
- [ ] Perform final local-developer verification and visual parity review against
      `https://getspot.live/` after Phase 9 is complete:
  - `pnpm exec nx build @app/landing`
  - Targeted lint & typecheck across `@app/landing` and `libs/landing/*`
  - Visual check at mobile (`390×844`), tablet (`800×1024`), and desktop
    (`1440×1000`) confirming zero horizontal overflow, matched section
    proportions/media scale, smooth 60fps animations,
    keyboard navigation/focus rings, screen-reader landmarks, and
    `prefers-reduced-motion` compliance.

## Exit Criteria

- `@app/landing` achieves brick-by-brick structural, visual, and interactive
  parity with `https://getspot.live/`, passes Nx boundary/lint/build checks,
  and all secondary routes + localization switches work seamlessly.
- All verification checks are executed and confirmed by the local developer
  before marking Phase 8 items `[x]`.
