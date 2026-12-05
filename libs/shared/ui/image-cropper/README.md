# Shared UI Image Cropper

Reusable Angular image-cropping UI for the Project Posisu workspace.

The public import path is `@lib/shared-ui-image-cropper`. The library lives in
`libs/shared/ui/image-cropper` and follows the workspace's Nx and Angular 22
conventions. Feature-specific demos belong in the console Examples feature;
this package must not depend on that feature.

Library implementation is tracked in `docs/IMAGE_CROPPER_MASTERPLAN.md`.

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
alongside that call. Crop requests play one border rotation and a brief shutter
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
