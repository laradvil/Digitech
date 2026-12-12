# Phase 9 — Reference Fidelity Corrective Pass

The 2026-12-09 desktop and mobile review found that the current landing page
has the right section names but misses the reference's media quality, visual
scale, and page rhythm. Use [the current parity audit](./README.md#current-parity-audit)
and [getspot.live](https://getspot.live/) as the comparison baseline.

This phase corrects the visual system while keeping all claims, examples, and
conversion targets true to Project Posisu. It does not copy SPOT's product
capabilities into Posisu copy.

## Progress

- The developer confirmed the comparison baseline is complete at the requested
  desktop, tablet, and mobile viewports.
- The hero's top rhythm has been tightened so the paired story scenes begin
  sooner, and the panels now use a wider desktop composition. The developer
  reports all checks passed for this work; the hero rework task is complete.
- The How It Works and Highlights previews now use the Kaya token for their
  remaining ambient glows, removing the last hardcoded yellow tints in landing
  feature scenes.
- The first How It Works scene now depicts the real workspace selection and
  six-digit PIN sign-in sequence with the seeded Harbor Cafe workspace. The
  reports scene now includes browser chrome and a wider screen composition.
  The developer reports local verification passed.
- The Possibilities stage now uses the real `/terminal` route in its browser
  frame, and its catalog vignette follows the current seeded product categories.
  Visual review and local verification for these latest edits remain open.
- The desktop possibilities composition now puts its sticky media stage on the
  left and the story list on the right; mobile keeps the media before the list.
- The hero and use-case scenes use the console's seeded product names, prices,
  order examples, and workspace names. The highlight previews now use seeded
  order examples and counts, and the activation-code scene no longer invents a
  usable-looking code.
- FAQ coverage was expanded to eight entries in both locales. Support and
  Privacy destination pages and article detail routes were added in the earlier
  pass.
- Phase 9 remains active. The How It Works and Highlights scene pass is in
  progress. Broader article and support-content fidelity, localization review,
  keyboard/screen-reader/reduced-motion checks, and the canonical conversion
  destination remain open. The deployment's console URL is not configured in
  this repository.

## Candidate Tasks

- [x] Establish the comparison baseline before editing:
  - Capture the reference and local Posisu at `1440×1000`, `800×1024`, and
    `390×844` with the same section anchors and scroll position.
  - Record hero/section heights, content widths, media ratios, headline wraps,
    spacing between sections, and mobile stacking order.
  - Keep the captures with the developer's review notes; the agent does not run
    local builds or visual browser verification.
- [x] Rework the hero and live story to match the reference's scale and media
      weight:
  - Use the desktop composition of a large centered wordmark, short tagline,
    short explanation, prominent Kaya primary action, and two complete
    browser-window scenes beginning within the opening viewport.
  - On mobile, preserve the same hierarchy and a legible first scene without
    shrinking the CTA or clipping the browser mockup.
  - Replace the current schematic item tiles with a detailed, coherent Posisu
    workflow scene: real console-like order/catalog content, readable browser
    chrome, distinct people/cursors, and a visible synchronized action.
  - Keep copy and CTA destination grounded in the actual Posisu product; do not
    point the primary conversion action at the informational `/about` page.
- [x] Raise the fidelity of How It Works and Highlights media:
  - Keep the three equal tall How It Works cards, but make each scene read as a
    complete Posisu screen or workflow with detailed visual content, clear
    active states, and concise copy below the media.
  - Give each Highlights state a large, believable page scene with its own
    distinct content and people. Ensure the selected pill changes the scene,
    cursor/reaction state, and supporting copy together.
  - Prefer bundled, licensed product imagery or carefully composed
    code-native browser scenes over abstract placeholder blocks. Avoid remote
    hot-linked assets.
- [ ] Correct the Possibilities composition and detail routes:
  - On desktop, put the sticky media stage on the left and the seven expandable
    Posisu stories on the right, matching the reference's composition. On mobile,
    show the active scene above its story content.
  - Link each `Read more` action to `/use-cases/:slug`. Each detail page gets a
    distinct hero scene, three-step workflow, accurate FAQ, related stories, and
    a clear return path to the index.
  - Retain `#slug` only as a supported index shortcut if it remains useful; it
    does not replace the individual story pages.
- [ ] Rework the Journal and supporting content:
  - Replace abstract card illustrations with detailed, topic-specific browser
    or product imagery. Keep colored text panels, balanced title wrapping, and
    the horizontal mobile snap track.
  - Expand each article into a complete readable story with a clear lead,
    section hierarchy, metadata, and relevant links. Do not present three short
    summary paragraphs as a finished article.
  - Expand FAQ coverage from four items to the full product question set needed
    for sign-in/workspace setup, roles, touch/desktop use, language, privacy,
    and supported routes. Keep answers factual and link to support/privacy.
  - Expand Support and Privacy pages so they are useful destinations, not
    placeholder summaries. Product and privacy statements must match the
    current implementation and must not imply external compliance or storage
    guarantees that are not documented.
- [ ] Correct conversion and footer actions:
  - Choose and document one canonical Posisu conversion target, then use it in
    the hero, navbar, and final CTA.
  - Match the reference's large final action and secondary community
    action while preserving keyboard focus, contrast, and mobile hit targets.
  - Include only footer destinations that exist for Posisu; add feedback or
    community links only when their destinations are configured.
- [ ] Finish the interactive layer:
  - Render two independently moving buddy cursors in the story scenes, with
    contextual speech/reactions and clear scene boundaries. Do not attach both
    personas to one shared pointer coordinate.
  - Add cursor badges to the intended hover zones and keep the normal pointer
    available to keyboard and touch users.
  - Preserve reduced-motion behavior, pause controls where motion is ongoing,
    and the existing accessible static story state.
- [ ] Keep English and Indonesian parity through every corrected scene, route,
      article, CTA, cursor, and accessible label. Validate every content bundle at
      the Zod boundary.

## Exit Criteria

- The desktop and mobile captures follow the same section order, relative
  scale, media placement, spacing, and color rhythm as the reference.
- Browser/product scenes read as complete, purposeful Posisu workflows rather
  than generic panels or abstract decoration.
- Every use-case, journal, support, privacy, and conversion link resolves to a
  complete Posisu destination.
- Every visual and content claim remains accurate to the Posisu implementation.
- The local developer confirms targeted build, lint, typecheck, responsive,
  keyboard, screen-reader, and reduced-motion checks before Phase 9 is marked
  complete.
