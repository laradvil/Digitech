# Shared UI Image Cropper

Reusable Angular image-cropping UI for the Project Posisu workspace.

The core public import path is `@lib/shared-ui-image-cropper`. The optional
Material dialog entry point is `@lib/shared-ui-image-cropper/dialog`. The
interactive Playground is hosted by the separate `@app/image-cropper-demo`
application and is not part of the reusable library package. The library lives
in `libs/shared/ui/image-cropper` and follows the workspace's Nx and Angular 22
conventions. The library owns the reusable cropper and dialog presets; the demo
application hosts the Playground.

Library implementation is tracked in `docs/IMAGE_CROPPER_MASTERPLAN.md`.

The dialog is an opt-in secondary entry point. It uses Angular Material and
provides its own shell and styling tokens without depending on console UI
components. Consumers that only need the cropper can use the core entry point
without installing Angular Material.

Install Angular Material in a host that imports the dialog entry point.
The Material peer is optional for hosts that use only the core cropper.
The dialog shell can be customized with `--pos-ic-dialog-surface-color`,
`--pos-ic-dialog-text-color`, `--pos-ic-dialog-muted-color`,
`--pos-ic-dialog-border-color`, `--pos-ic-dialog-panel-color`,
`--pos-ic-dialog-panel-high-color`, `--pos-ic-dialog-accent-color`,
`--pos-ic-dialog-on-accent`,
`--pos-ic-dialog-radius`, and `--pos-ic-dialog-font`.
The Playground has independent `--pos-ic-playground-*` tokens, including
`--pos-ic-playground-width`, `--pos-ic-playground-accent-color`,
`--pos-ic-playground-surface-color`, `--pos-ic-playground-text-color`,
`--pos-ic-playground-muted-color`, `--pos-ic-playground-border-color`, and
`--pos-ic-playground-mono-font`.

## Theme and style overrides

The component accepts `theme="light"`, `theme="dark"`, or `theme="system"`
and an optional `accentColor`. These set the cropper's own palette defaults;
they do not depend on Project Posisu design tokens. The system mode follows
`prefers-color-scheme`.

Consumers can override visual roles on the host element with CSS custom
properties. Theme defaults are fallbacks, so values inherited from the host
remain effective in every theme:

```html
<pos-image-cropper
  theme="light"
  [accentColor]="'#8b5cf6'"
  style="--pos-ic-surface: #fff; --pos-ic-frame-border: 2px solid #8b5cf6"
></pos-image-cropper>
```

Supported custom properties are `--pos-ic-accent`, `--pos-ic-surface`,
`--pos-ic-text`, `--pos-ic-overlay-color` (or `--pos-ic-outline-color`),
`--pos-ic-frame-border`, `--pos-ic-frame-radius`, `--pos-ic-hover-border-color`,
`--pos-ic-focus-border`, `--pos-ic-focus-ring`, `--pos-ic-disabled-opacity`,
`--pos-ic-handle-size`, `--pos-ic-handle-hit-size`, `--pos-ic-handle-border`, `--pos-ic-handle-radius`,
`--pos-ic-handle-background`, `--pos-ic-handle-hover-border`,
`--pos-ic-handle-hover-background`, `--pos-ic-handle-focus-border`,
`--pos-ic-handle-focus-background`, `--pos-ic-status-color`, and
`--pos-ic-error-color`.

The source limit defaults to 3 MB and can be changed with `maxSourceBytes`. It is
checked when loading an image; changing it does not reload the current image.
Local files are rejected before decoding; remote responses are size checked from
their declared length and while streaming. Hold Shift and scroll to zoom, use
Shift+drag or Shift+Arrow to pan, and Ctrl+drag the crop frame or image to rotate.
Shift+wheel zoom is enabled by default and can be disabled with
`[enableWheelZoom]="false"`. Call `resetCropper()` to reset the crop selection;
consumers that own the transform and crop settings should restore those inputs
alongside that call. Press Enter while the crop frame is focused to create a
crop result, including when automatic cropping is disabled. Crop requests play
one border rotation and a brief shutter
close before rendering, then play a short locally generated shutter sound.
Disable it with `[shutterSound]="false"`. The animation and delay are skipped
when reduced motion is enabled.

When `roundCropper` is enabled, the exported pixels are clipped to an ellipse
matching the final output dimensions. PNG, WebP, and ICO can retain transparent
corners when `backgroundColor` is omitted. JPEG and BMP use `backgroundColor`
or white behind the ellipse because those formats do not support transparency.
If `backgroundColor` is provided for any format, it fills the output corners.

An explicit `accentColor` input takes precedence for the accent token. Host
custom properties override all other theme fallback values. No `::ng-deep` or
global console token changes are required.
