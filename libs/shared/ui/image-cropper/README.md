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
<ngx-image-cropper
  theme="light"
  [accentColor]="'#8b5cf6'"
  style="--ngx-ic-surface: #fff; --ngx-ic-frame-border: 2px solid #8b5cf6"
></ngx-image-cropper>
```

Supported custom properties are `--ngx-ic-accent`, `--ngx-ic-surface`,
`--ngx-ic-text`, `--ngx-ic-overlay-color` (or `--ngx-ic-outline-color`),
`--ngx-ic-frame-border`, `--ngx-ic-frame-radius`, `--ngx-ic-hover-border-color`,
`--ngx-ic-focus-border`, `--ngx-ic-focus-ring`, `--ngx-ic-disabled-opacity`,
`--ngx-ic-handle-size`, `--ngx-ic-handle-hit-size`, `--ngx-ic-handle-border`, `--ngx-ic-handle-radius`,
`--ngx-ic-handle-background`, `--ngx-ic-handle-hover-border`,
`--ngx-ic-handle-hover-background`, `--ngx-ic-handle-focus-border`,
`--ngx-ic-handle-focus-background`, `--ngx-ic-status-color`, and
`--ngx-ic-error-color`.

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

An explicit `accentColor` input takes precedence for the accent token. Host
custom properties override all other theme fallback values. No `::ng-deep` or
global console token changes are required.
