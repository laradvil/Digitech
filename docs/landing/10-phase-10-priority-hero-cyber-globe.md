# Phase 10 — Priority Hero Cyber Globe

**Status:** Complete. Phase 9's broader reference-fidelity review remains open.

Add the shared `CyberGlobe` as a restrained hero background. The globe follows
pointer movement without capturing clicks intended for the hero, uses the Kaya
design token for its markers, and remains a decorative layer behind the
existing wordmark, calls to action, and product story.

## Tasks

- [x] **Priority interaction:** Start with a smaller hero globe and zoom it
      with ordinary mouse-wheel scrolling over the globe. Keep panning on
      Shift+left mouse drag; pointer presses must pass through to hero controls.
- [x] **Priority visual:** Replace the blurred cloud veil with a crisp aurora
      gradient between the globe and hero content, using Kaya and teal tokens while
      keeping headings, copy, and actions readable.
- [x] Render `CyberGlobe` in the landing hero using existing shared UI.
- [x] Add opt-in hover pointer response while preserving the shared component's
      existing drag behavior for current console uses.
- [x] Use the Kaya token for marker colors and keep the globe behind hero
      content without blocking links or buttons.
- [x] Bundle the shared land-dot asset with the landing application.
- [x] Respect reduced-motion preferences and review mobile and desktop
      composition, contrast, keyboard interaction, and pointer hit targets.
- [x] Local developer reports verification checks passed.

## Exit Criteria

- The hero globe renders from the landing app's own public assets.
- A sharp, token-based aurora gradient improves text contrast without blurring
  the globe or blocking hero controls. The globe starts at a restrained scale;
  ordinary wheel scrolling over the globe zooms it, while Shift+left drag pans.
- Fine-pointer movement gently rotates the globe without click-and-drag and
  without intercepting hero actions. Wheel scrolling over the globe zooms;
  Shift+left drag pans. Ordinary page scrolling outside the globe remains
  intact, and reduced-motion users get a static globe.
- The existing console globe retains its current drag interaction by default.
- The local developer confirmed the verification checks passed.
