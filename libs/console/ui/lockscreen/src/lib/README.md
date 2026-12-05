# Standalone lock screen

`Lockscreen` is a standalone Angular UI component. It owns its clock, queue
widget, responsive layout, background rendering, Enter key handling, and unlock
button. It does not import or call the globe component. The host application
owns authentication and decides what to do after `unlockRequested`.

## Configuration

Pass a `LockscreenConfig` object through the required `config` input. The
configuration is readonly and `backgrounds` is an ordered list of static layers.
Each layer has a unique `id`, a numeric `order`, and a discriminated type:

- `{ id, order, kind: 'gradient', css? }` uses the built-in palette or a custom
  CSS background value.
- `{ id, order, kind: 'color', color }` adds a solid color layer.
- `{ id, order, kind: 'image', src, alt?, position?, overlay? }` adds a cover
  image layer.

Projected Angular components form a separate configurable layer above or below
the static layers. Set `projectedBackgroundOrder`; each projected component uses
its own `layerOrder` to order itself within that layer. This supports
compositions such as a grid beneath a 3D globe without making the lock screen
depend on either component.

`queueItems` are generic display rows. Map application data to
`LockscreenQueueItem` in the host instead of making the component depend on a
POS order model.

Optionally provide `shiftSummary` to show a cashier sales card with paid order
count and average ticket. Its visibility is controlled by
`showShiftSummaryWidget`; the host owns the session and sales calculations.

## Example

```ts
import { Lockscreen, type LockscreenConfig } from './lockscreen';

readonly lockConfig: LockscreenConfig = {
  appearance: 'light',
  brand: 'Example',
  caption: 'Welcome back.',
  unlockLabel: 'Continue',
  busyLabel: 'Checking…',
  connectedLabel: 'Online',
  queueTitle: 'UP NEXT',
  queueActiveLabel: 'ACTIVE',
  keyboardHint: 'PRESS ENTER OR TAP TO CONTINUE',
  localTimeLabel: 'LOCAL TIME',
  queueItems: [],
  queueEmptyTitle: 'Nothing waiting',
  queueEmptyDescription: 'Your queue is clear.',
  backgrounds: [
    {
      id: 'photo',
      order: 0,
      kind: 'image',
      src: '/images/lockscreen.jpg',
      position: 'center'
    },
    {
      id: 'tint',
      order: 1,
      kind: 'color',
      color: 'rgba(8, 12, 25, .24)'
    },
  ],
  projectedBackgroundOrder: 10,
};
```

```html
<app-lockscreen
  [config]="lockConfig"
  [busy]="authenticating()"
  [fading]="leaving()"
  (unlockRequested)="beginAuthentication()"
/>
```

For a custom or animated background, use the projected variant:

```html
<app-lockscreen [config]="lockConfigWithProjectedBackground">
  <app-custom-background lockscreen-background-layer />
</app-lockscreen>
```

To host the screen on its own URL, use it as the view for an Angular route.
Handle `unlockRequested` by authenticating and navigating to the protected
route. The component only provides presentation and interaction; it does not
provide authentication or route protection.

## Inputs and outputs

- `config` (`LockscreenConfig`, required): Text, queue rows, and background
  choice.
- `busy` (`boolean`): Disables unlock while the host performs work.
- `fading` (`boolean`): Fades lock screen content before host navigation.
- `canUnlock` (`boolean`, default `true`): Disables unlock until the host is
  ready to accept the request.
- `unlockRequested` (`void` output): Fired by Enter or the unlock button.

Import `Lockscreen` from `src/app/lockscreen` in the standalone host component's
`imports` array. `appearance` is owned by this component and can be set to
`'dark'` or `'light'`; it does not follow the host app's theme. The component
uses Angular standalone APIs and Angular's `DatePipe`, has no Tailwind
dependency, and scopes its Material button colors, density, and shape to its own
appearance setting. Because the unlock control uses Angular Material M3 and the
component uses `mat-icon`, the host app must include Angular Material's button
and icon packages, a Material theme, and an icon font or icon registry.
