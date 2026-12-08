# Phase 7 — Journal Cards, FAQ Accordion & Final CTA

Replicate the lower editorial conversion sections of `https://getspot.live/`:
the vibrant 3-card `#journal` showcase, the `#faq` accordion list, and the
high-impact `#download` final CTA block.

## Candidate Tasks

- [x] Build `LandingJournalSection` & `LandingJournalCard` in `libs/landing/ui`:
  - Top `LandingMarqueeEyebrow` (`Journal`) + masked headline (`The internet is better together`).
  - Responsive card track: horizontal scroll-snap carousel on mobile
    (`flex overflow-x-auto snap-x snap-mandatory gap-5`, each card `w-[82%] shrink-0 snap-start`)
    transitioning to a 3-column grid on desktop (`md:grid md:grid-cols-3 md:gap-8`).
  - 3 high-saturation rounded-`[28px]` cards with black ink (`text-black`) and
    hover lift (`hover:-translate-y-1 ease-[cubic-bezier(0.16,1,0.3,1)]`):
    - Card 1: `#FDE047` (yellow), `620/388` top illustrated graphic,
      `Essay · 6 min read`, balanced `type-landing-h3` title, publication date,
      and arrow icon sliding `group-hover:translate-x-1`.
    - Card 2: `#5EEAD4` (mint/teal), `Essay · 5 min read`.
    - Card 3: `#A78BFA` (violet), `Idea · 6 min read`.
  - Centered `Read the journal` underlined link below the grid routing to
    `/journal`.
- [x] Build `LandingFaqAccordion` in `libs/landing/ui`:
  - Centered masked `type-landing-headline` (`Questions?`).
  - `max-w-[900px] mx-auto` list with `divide-y divide-white/10 border-y border-white/10`.
  - Each FAQ row uses a semantic `<h3><button type="button" aria-expanded ...>`
    with `hover:bg-white/[0.03]`, visible `focus-visible:ring-2 focus-visible:ring-white/60`,
    rotating `+` icon, smooth CSS grid-row / height reveal for `<div role="region">`,
    and inline underlined links where answers reference `/support` or external
    destinations.
  - Default the first FAQ item open (`aria-expanded="true"`) matching
    `getspot.live`.
- [x] Build `LandingFinalCtaSection` (`#download`) in `libs/landing/ui`:
  - Centered giant headline (`All eyes on you.`), subtitle (`max-w-[40ch]`),
    and oversized `#FF5A1F` rounded-full pill CTA (`px-10 md:px-16 pt-5 md:pt-8 pb-2 md:pb-4`)
    with `type-landing-h2` primary label and `type-landing-p` subtext.
  - Secondary community pill below (`Join our Discord` / community link) with
    `rounded-full border border-white/25 bg-black/60 hover:border-[#5865F2] hover:bg-[#5865F2]`
    and SVG emblem.

## Exit Criteria

- Journal mobile carousel snaps cleanly without causing horizontal page
  overflow (`overflow-x: hidden` on outer section/container) and converts to a
  3-column equal-height grid at `md`+.
- FAQ accordion supports single/multi toggle, keyboard navigation, and inline
  link focus without clipping answer text.
- Final CTA buttons preserve high contrast and large Big-Picture hit targets.
