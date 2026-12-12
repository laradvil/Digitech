# Scroll ruler: chapters edition

The ruler now understands the structure of the page. Sections become labelled
notches on the scale, the needle readout rolls to the current chapter
(`02/The lineup`), hovering a notch snaps and previews it, and clicking jumps
to it. With no chapters on the page it behaves exactly like the original ruler.

## Files

| File                             | Role                                                               |
| -------------------------------- | ------------------------------------------------------------------ |
| `scroll-ruler.ts / .html / .css` | The component                                                      |
| `scroll-ruler.config.ts`         | Options, defaults, presets, DI token, `provideScrollRulerOptions`  |
| `scroll-ruler-chapter.ts`        | `posRulerChapter` directive, `posRulerChapterLabel` slot, registry |

## Defining chapters

Three sources, merged and sorted by position (duplicates of one element are dropped):

```html
<!-- 1. Directive -->
<section posRulerChapter="Crafting Apps">…</section>

<!-- 2. Selector, label from data-ruler-label / aria-label / first heading / id -->
<pos-shared-ui-scroll-ruler
  [config]="{ chapters: { selector: 'main > section' } }"
/>

<!-- 3. Explicit: element, CSS selector or px offset -->
<pos-shared-ui-scroll-ruler
  [chapters]="[
  { label: 'Intro', target: 0 },
  { label: 'Pricing', target: '#pricing' },
]"
/>
```

## Configuring

Precedence: defaults < `provideScrollRulerOptions()` < `[config]` on the instance.

```ts
// app.config.ts
providers: [provideScrollRulerOptions({ ...SCROLL_RULER_PRESETS.editorial })];
```

```html
<pos-shared-ui-scroll-ruler
  [config]="{
    side: 'left',
    reveal: 'always',
    scale: { divisions: 50, majorEvery: 10, labelEvery: 2 },
    readout: { mode: 'both', suffix: '' },
    chapters: { style: 'bracket', labels: 'active', scrollMargin: 72, activationPoint: 0.4 }
  }"
  (chapterChange)="onChapter($event)"
/>
```

Presets: `classic`, `minimal`, `editorial`, `technical`.

### Option groups

- **root**: `side`, `reveal` (`always | hover | scroll | hover-or-scroll`), `idleDelayMs`, `hitWidth`, `hideOnTouch`
- **scale**: `divisions`, `majorEvery`, `midEvery`, `showLabels`, `labelEvery`, `formatLabel(percent)`
- **readout**: `mode` (`percent | chapter | both | none`), `digits`, `suffix`, `flipAboveAt`
- **interaction**: `wheel`, `drag`, `keyboard`, `ghost`, `smooth`, `dragThreshold`, `keyStep`, `pageFactor`
- **chapters**: `enabled`, `selector`, `labelAttribute`, `labels` (`always | active | hover | never`), `style` (`notch | dot | bracket`), `formatLabel(chapter, total)`, `activationPoint`, `scrollMargin`, `snapRadius`, `keyboardJump`, `lastAtEnd`

### Custom label markup

```html
<pos-shared-ui-scroll-ruler>
  <ng-template posRulerChapterLabel let-chapter let-active="active">
    <b>{{ chapter.index }}</b> {{ chapter.label }}
  </ng-template>
</pos-shared-ui-scroll-ruler>
```

Import `ScrollRulerChapterLabel` (and `ScrollRulerChapterDirective` for `posRulerChapter`) in the consuming component.

### Styling

Everything visual is a CSS custom property, overridable from outside:
`--pos-ruler-accent`, `-ink`, `-surface`, `-idle-opacity`, `-frost-blur`, `-frost-strength`,
`-needle-length`, `-needle-glow`, `-readout-font`, `-duration`, `-ease`, `-tick-length`,
`-tick-mid-length`, `-tick-major-length`, `-label-font`, `-chapter-mark`, `-chapter-active`,
`-chapter-mark-length`, `-chapter-font`, `-chapter-bg`, `-chapter-radius`, `-chapter-padding`, `-chapter-gap`.

## API

Outputs: `(chapterChange)`, `(progressChange)`.
Methods (via `viewChild`): `goToChapter(chapter | id | 1-based index)`, `nextChapter()`, `previousChapter()`, `refresh()`.
Keyboard: arrows, PageUp/Down, Home/End as before, plus `Alt+↑/↓` to jump between chapters.

## Notes

- A chapter whose offset is past the max scroll is clamped to the bottom of the ruler. With `lastAtEnd` the last chapter activates at the end of the page.
- Chapter positions are re-measured on resize, content size changes, and when chapters or options change. Call `refresh()` after layout changes the ruler cannot observe.
- Notch labels overflow the ruler into the page, so keep the host unclipped by an `overflow: hidden` ancestor.
- `[config]` should be a stable object, or set once. A fresh literal each change-detection pass would be fine with signals (inputs compare by reference), but avoid rebuilding it in a getter.
