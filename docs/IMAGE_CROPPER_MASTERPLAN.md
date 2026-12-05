# Masterplan: Building the Project Posisu Angular Image Cropper

## Implementation Checklist

This checklist adapts the masterplan to the existing Project Posisu monorepo. Build the cropper as a reusable library in this workspace and host the Playground in a separate demo application so demo styles and code stay out of the console build. Do not generate a second Angular workspace.

The project contract assigns build, lint, and test verification to the local developer. Leave those checklist items open until the developer reports passing results. Keep the implementation within the active console/shared scope, use Angular 22 conventions, and keep browser and feature concerns out of provider-neutral library APIs.

### Phase 1 — Workspace Setup, Library Scaffolding & Strict Tooling

- [x] Inspect workspace conventions, Angular 22 configuration, library generators, path aliases, and package/build setup; record the target library location and public import path (`libs/shared/ui/image-cropper`, `@lib/shared-ui-image-cropper`).
- [x] Scaffold the cropper as a reusable library in the existing workspace; keep demo hosting inside the same Nx workspace.
- [x] Configure strict library TypeScript options compatible with workspace conventions, including `noImplicitOverride`, `noPropertyAccessFromIndexSignature`, `noUncheckedIndexedAccess`, and `exactOptionalPropertyTypes` where compatible.
- [x] Establish the library folder structure, public API barrel, and focused component/service/model boundaries.
- [x] Confirm the library builds through the workspace’s targeted project command; leave local verification status for the developer to report.

### Phase 2 — Domain Modeling & Strict TypeScript Contracts

- [x] Define immutable geometry, dimensions, resize direction, transform, option, and event contracts.
- [x] Define discriminated image-source inputs and explicit output format/output mode types.
- [x] Add Zod schemas for configuration or external inputs that cross a runtime trust boundary; export schemas and inferred types together.
- [x] Define defaults and validation rules for aspect ratio, dimensions, quality, transform values, and output constraints.
- [x] Export only supported public types and APIs from the library barrel.

### Phase 3 — Pure Services (Image Loading, EXIF & Canvas Engine)

- [x] Implement and document EXIF orientation parsing as a pure utility, including malformed and unsupported input handling.
- [x] Implement image loading/normalization for supported sources, with stale-request cancellation and object URL cleanup.
- [x] Implement pure geometry functions for initial placement, movement/resizing constraints, and display-to-natural coordinate mapping.
- [x] Implement crop/export rendering for transforms, output sizing, format, quality, background fill, Blob, and Base64 modes.
- [x] Keep canvas, URL, and browser APIs behind focused services with explicit resource lifecycle handling.

### Phase 4 — Core Signal-Driven Component

- [x] Implement the standalone `OnPush` cropper component with signal inputs, outputs, and models.
- [x] Resolve individual inputs and the options patch through one typed computed configuration.
- [x] React to source/config changes without stale async updates; observe container resizing and clean up observers on destroy.
- [x] Expose the documented imperative crop method for manual-crop mode.
- [x] Ensure disabled/loading/error states are represented explicitly and do not emit successful crop results for invalid state.

### Phase 5 — Interactive Template, Pointer Gestures & Styles

- [x] Build semantic cropper markup using Angular control flow and accessible labels.
- [x] Implement pointer capture for drag and resize, plus pinch zoom and image-pan behavior where configured.
- [x] Implement keyboard movement, step-size controls, visible focus, and reduced-motion-friendly interaction feedback.
- [x] Support Enter on the focused crop frame to trigger a crop in manual-crop mode.
- [x] Define a cropper-owned CSS custom-property namespace with defaults isolated from Project Posisu tokens.
- [x] Support dark/light and accent changes through documented theme inputs/attributes or host CSS custom-property overrides; avoid hardcoded console colors.
- [x] Define token fallback/precedence so a consuming application can override every visual role at the host without `::ng-deep` (including overlay, selection border, handles, hover, focus, and disabled states).
- [x] Verify that the component remains visually coherent with its own defaults and can inherit or map host theme/accent values when integrated into console features.

### Phase 6 — Testing, Documentation, Playground & Packaging

- [ ] Add focused tests for geometry, EXIF parsing, crop/export calculations, resource cleanup, and component signal/API behavior.
- [x] Host the interactive Playground in the separate `apps/image-cropper-demo` application, outside the console build and cropper package.
- [ ] Demonstrate file selection/drop and editing an image loaded from a supported remote URL; fetch the URL as a `Blob` before decoding/cropping, then show crop controls, transformations, output format, cropped preview, and output metadata.
- [ ] Add Playground controls or presets for light/dark mode and accent changes, and demonstrate host-level CSS-token overrides independently of console token definitions.
- [ ] Document public API, source limitations (including CORS for remote URLs), configuration, CSS token names, theme integration, and cleanup expectations.
- [ ] Confirm public exports and package metadata match the workspace’s library conventions.
- [ ] Record targeted build/lint/test commands and results after the local developer runs them; only then mark verification items complete.

### Phase 6 Follow-up — Interaction, Stability & Performance

- [ ] Add a reset action that restores transform, aspect ratio, flips, and crop/output settings while retaining the selected image.
- [ ] Support Shift+drag and Shift+Arrow to pan the image, Shift+wheel to zoom (enabled by default with a toggle), and Ctrl+drag to rotate.
- [ ] Enforce a configurable maximum source size of 3 MB by default for local and remote images before full decode/normalization.
- [ ] Prevent output, appearance, and unrelated crop-option changes from reloading or re-decoding the source image.
- [ ] Preserve crop-frame position when options change; reconcile geometry changes without unexpected frame jumps.
- [ ] Show a reduced-motion-aware walking pulse around the crop border while a crop is processing.
- [ ] Add an optional, configurable shutter sound that plays after the shutter animation.
- [ ] Halve the visible resize handle size while retaining a usable accessible pointer/touch target.
- [ ] Keep crop-frame hover styling from changing its geometry or shifting its position.
- [ ] Document and expose the new size limit, reset behavior, and gesture controls in the Playground and public API documentation.

### Phase 7 — Reusable Image Cropper Dialog Entry Point

Expose the dialog as an optional secondary entry point from the shared cropper library. Keep the core cropper import free from Material UI requirements, and keep the dialog free from console-specific components, tokens, and business logic. Host the Playground in the separate demo application. The dialog owns its shell and `pos-ic-dialog-*` styling tokens.

- [x] Scaffold the optional `dialog` secondary entry point and standalone demo app; export typed dialog data/result contracts.
- [x] Keep the core entry point Material-free, declare Material as an optional peer for the dialog entry point, and remove console component/theme dependencies from the shared library.
- [x] Compose the existing `ImageCropper`; keep file selection, dialog actions, and Material controls in the wrapper.
- [x] Give the dialog its own compact header with title/source name on the left, editing actions centered, and an explicit close button on the right.
- [x] Start with a combined drag/drop and file-select view; after a source is selected, switch the same workspace area to the crop editor.
- [x] Show the cropped result in a left pane and the crop editor in a right pane at desktop widths, with a balanced default split.
- [x] Provide icon controls for rectangular and rounded crop, a Material aspect-ratio select, and an output-format select.
- [x] Add a shortcut/help hint that documents supported keyboard and pointer gestures.
- [x] Provide Clear, Cancel, and Apply actions: Clear releases the current source/result resources and returns to upload; Cancel closes without applying; Apply closes with the typed crop result and selected settings.
- [x] Prevent accidental dismissal from backdrop clicks or Escape; close only through explicit visible controls such as the header close button or Cancel, and use Apply to confirm the result.
- [x] Handle Enter from the crop frame to update the preview and Ctrl+Enter from the dialog to apply a current result or crop first when needed; preserve native control Enter behavior.
- [x] Define preview behavior before the first crop and update the result preview only from completed crop results.
- [x] Adapt the layout to the dialog's available width: preserve side-by-side panes when each remains usable, switch to Edit/Result tabs when constrained, and default to Edit on narrow screens.
- [x] Keep upload, crop gestures, controls, and actions accessible and usable with touch on tablet and mobile layouts.
- [x] Document how consuming features open the dialog, provide initial options, handle the result, and manage returned Blob/object URL resources.
- [ ] Record targeted build/lint/test commands and results after the local developer runs them; only then mark verification items complete.

### Phase 8 — Release Pipeline (Only if the library is published)

- [ ] Confirm the intended package name, versioning policy, supported Angular peer range, and release owner.
- [ ] Verify production package contents, peer dependencies, and side-effect metadata using the workspace packaging workflow.
- [ ] Add changelog/version/publish automation only after publication is explicitly in scope.

## Architectural Vision & Core Principles

This masterplan outlines the step-by-step engineering blueprint for building a high-performance, zero-dependency, accessible image cropper library for modern Angular (v20/v21+). Modeled after the proven API surface of `Mawi137/ngx-image-cropper`, this implementation leverages modern Angular primitives and the **latest Angular style guide** to eliminate `Zone.js` overhead, maximize tree-shakability, and enforce strict TypeScript safety.

### Modern Angular & TypeScript Standards Applied

* **Latest Angular File Naming Conventions (v20+ Style Guide):** Eliminates legacy dot-separated type suffixes (`.component.ts`, `.service.ts`, `.model.ts`) in favor of concise, descriptive hyphenated names (`image-cropper.ts`, `image-loader.ts`, `crop-engine.ts`, `cropper-options.ts`), reserving dot suffixes strictly for test specs (`.spec.ts`).

* **Standalone-First Architecture:** Zero `NgModule` boilerplate. Components and directives are standalone by default.

* **Zoneless & `OnPush` Ready:** 100% reactive state driven by `signal()`, `computed()`, and `linkedSignal()`. No `BehaviorSubject` or `ngOnChanges` lifecycle hacks.

* **Signal-Based Component API:** Strictly uses `input()`, `input.required()`, `output()`, and `model()` (for two-way bindings like `[(cropper)]` and `[(transform)]`).

* **Modern DOM & Lifecycle Hooks:** Replaces `@HostListener` and `@ViewChild` decorators with `host` metadata bindings, `viewChild.required()`, `afterNextRender()`, and `DestroyRef`.

* **Strict TypeScript:** `strict: true`, discriminated unions for image sources, `readonly` interfaces, and zero `any` types.

* **Pointer Events API:** Unified mouse, touch, and stylus handling via native `PointerEvent` (`pointerdown`, `pointermove`, `pointerup`, `setPointerCapture`) rather than fragmented mouse/touch listeners.

---

## Phase 0: Comprehensive Feature Breakdown (What We Are Building)

Before writing a single line of configuration or code, here is the complete inventory of features supported by `ngx-image-cropper` that our library will deliver with full API parity:

### 1. Flexible Image Ingestion & Automatic Normalization
* **Multi-Source Input:** Seamlessly accepts images via native file input change events (`imageChangedEvent`), raw `File` or `Blob` objects (`imageFile`), Base64 data URIs (`imageBase64`), or remote HTTP/HTTPS URLs (`imageURL` with automatic CORS handling).
* **Automatic EXIF Orientation Correction:** Mobile cameras embed rotation/flip metadata inside JPEG EXIF headers. The library parses binary EXIF tags automatically and renders the photo upright without external dependencies.
* **90-Degree Canvas Rotation & Aspect Containment:** Supports rotating the base canvas in $90^\circ$ increments (`canvasRotation`) and optionally padding/fitting non-matching images inside a target container ratio (`containWithinAspectRatio`) with a configurable fill color (`backgroundColor`).

### 2. Interactive Cropper Frame & Gestures
* **8-Directional Resize & Drag:** Users can drag the cropper frame smoothly across the image or resize it from any of the 4 edges (`top`, `bottom`, `left`, `right`) and 4 corners (`topleft`, `topright`, `bottomleft`, `bottomright`).
* **Unified Mouse, Touch & Pinch-to-Zoom:** Built on Pointer Events so desktop mice, styluses, single-finger touch drags, and two-finger pinch-to-zoom gestures work natively without scroll interference.
* **Image Panning Mode (`allowMoveImage`):** Allows locking the cropper frame in place while the user drags/pans the underlying image itself.
* **Round / Circular Cropper Mask (`roundCropper`):** Visually masks the selection and clips exported pixels to an ellipse matching the final output dimensions. PNG, WebP, and ICO preserve transparent corners when no background is configured; JPEG and BMP use the configured background or white.

### 3. Aspect Ratio & Dimension Constraints
* **Aspect Ratio Locking:** Enforce fixed proportions (`aspectRatio`, e.g., `1` for square, `16 / 9` for widescreen) via `maintainAspectRatio`, or unlock for freeform cropping.
* **Min / Max / Static Boundaries:** Constrain the selection box in natural image pixels using `cropperMinWidth`, `cropperMinHeight`, `cropperMaxWidth`, and `cropperMaxHeight`, or lock the selection to an exact fixed pixel size via `cropperStaticWidth` and `cropperStaticHeight`.
* **Responsive Viewport Scaling:** Automatically recalculates and scales the cropper box proportionally when the host container or browser window resizes.

### 4. Real-Time Non-Destructive Image Transformations (`[(transform)]`)
* **Smooth Zooming (`scale`):** Scale the image up or down smoothly around its center.
* **Arbitrary Angle Rotation (`rotate`):** Rotate the image to any degree (e.g., $-45^\circ$ to $+45^\circ$ straightening sliders) with automatic bounding-box math during export.
* **Horizontal & Vertical Flipping (`flipH`, `flipV`):** Mirror the image horizontally or vertically in real time.
* **Programmatic Translation (`translateH`, `translateV`):** Offset the image position programmatically alongside user drag gestures.

### 5. High-Precision Output & Export Pipeline
* **Multiple Formats & Quality Control:** Export cropped results as `png`, `jpeg`, `webp`, `bmp`, or `ico` (`format`), with configurable compression quality (`imageQuality` from `0` to `100`).
* **Blob or Base64 Output (`output`):** Defaults to memory-efficient `Blob` + `objectUrl` (`output="blob"`) to keep the main thread fast, with instant opt-in support for `base64` strings (`output="base64"`).
* **Output Resizing (`resizeToWidth`, `resizeToHeight`, `onlyScaleDown`):** Automatically downscale or upscale the final exported image to exact target dimensions while preserving aspect ratio, with an `onlyScaleDown` guard to prevent upscaling low-resolution uploads.
* **Auto-Crop vs. Manual Trigger (`autoCrop`):** Automatically emit `ImageCroppedEvent` whenever the user finishes moving/resizing or changes transforms, or disable `autoCrop` and call `.crop()` imperatively on button click.

### 6. Accessibility (A11y), Keyboard Control & Themeability
* **Full Keyboard Navigation:** Focusing the cropper frame enables Enter to crop, arrow-key nudging (`ArrowUp`, `ArrowDown`, `ArrowLeft`, `ArrowRight`), accelerated movement (`Shift + Arrow`), and dynamic step-size switching via number keys (`1`–`9` controlling `initialStepSize`).
* **ARIA Compliance:** Configurable `imageAltText` and `cropperFrameAriaLabel` attributes for screen readers.
* **CSS Custom Properties:** Complete visual customization (`--cropper-outline-color`, `--cropper-overlay-color`, `--cropper-border`, `--cropper-resize-square-bg`, etc.) without needing `::ng-deep` view-encapsulation hacks.

---

## Phase 1: Workspace Setup, Library Scaffolding & Strict Tooling

### Brick 1.1: Initialize Angular Library Workspace

Set up an Angular workspace dedicated to library development alongside a sandbox playground application for visual verification and testing.

* Generate workspace without a default app: `ng new pos-modern-cropper-ws --create-application=false --strict`
* Generate the library: `ng generate library pos-modern-cropper`
* Generate the demo/test harness app: `ng generate application playground --style=scss --routing=false`
* Configure `angular.json` and `tsconfig.json` path mappings (`"pos-modern-cropper": ["dist/pos-modern-cropper"]`) and enable `ng-packagr` watch builds.

### Brick 1.2: Strict TypeScript & Linting Rules

Enforce library-grade compiler strictness in `tsconfig.lib.json`:

* `"strict": true`
* `"noImplicitOverride": true`
* `"noPropertyAccessFromIndexSignature": true`
* `"noUncheckedIndexedAccess": true`
* `"exactOptionalPropertyTypes": true`
* Configure `angular-eslint` with rules enforcing `prefer-signals`, `prefer-on-push-component-change-detection`, and `use-injectable-provided-in`.

### Brick 1.3: Folder & Barrel Architecture (Latest Angular File Naming Convention)

Organize `projects/pos-modern-cropper/src/` using the modern Angular naming standard (no `.component`, `.service`, or `.model` suffixes; `.spec.ts` reserved for tests):

```text
src/
├── lib/
│   ├── components/
│   │   ├── image-cropper.ts                # Main orchestrator component
│   │   ├── image-cropper.html              # Component template
│   │   ├── image-cropper.scss              # Component styles & CSS variables
│   │   └── image-cropper.spec.ts           # Zoneless component test suite
│   ├── models/
│   │   ├── cropper-options.ts              # Configuration & input types
│   │   ├── cropper-position.ts             # Coordinate geometry types
│   │   ├── image-transform.ts              # Scale, rotate, flip types
│   │   └── cropper-events.ts               # Output payloads (ImageCroppedEvent, LoadedImage)
│   ├── services/
│   │   ├── image-loader.ts                 # File, Base64, URL, EXIF normalization
│   │   ├── image-loader.spec.ts            # Loader unit tests
│   │   ├── crop-engine.ts                  # Offscreen/HTML5 Canvas rendering & export
│   │   ├── crop-engine.spec.ts             # Canvas export unit tests
│   │   ├── geometry.ts                     # Pure functions for clamping, aspect ratio, resize math
│   │   └── geometry.spec.ts                # Geometry math unit tests
│   └── utils/
│       ├── exif-parser.ts                  # Binary EXIF orientation parser
│       └── exif-parser.spec.ts             # EXIF parser unit tests
└── public-api.ts                           # Strict public exports
```

---

## Phase 2: Domain Modeling & Strict TypeScript Contracts

### Brick 2.1: Coordinate & Geometry Models (`models/cropper-position.ts`)

Define immutable geometric primitives representing the crop selection box in both **display space** (CSS pixels relative to the rendered preview) and **natural image space** (actual source pixels).

```ts
export interface CropperPosition {
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
}

export interface Dimensions {
  readonly width: number;
  readonly height: number;
}

export type ResizeDirection =
  | 'top' | 'bottom' | 'left' | 'right'
  | 'topleft' | 'topright' | 'bottomleft' | 'bottomright'
  | 'move' | 'move-image';
```

### Brick 2.2: Transformation & Options Models (`models/image-transform.ts` & `models/cropper-options.ts`)

```ts
export interface ImageTransform {
  readonly scale?: number;
  readonly rotate?: number;
  readonly flipH?: boolean;
  readonly flipV?: boolean;
  readonly translateH?: number;
  readonly translateV?: number;
}

export type OutputFormat = 'png' | 'jpeg' | 'webp' | 'bmp' | 'ico';
export type OutputType = 'blob' | 'base64';
export type ImageAlignment = 'left' | 'center';

export interface CropperOptions {
  readonly format: OutputFormat;
  readonly output: OutputType;
  readonly aspectRatio: number;
  readonly maintainAspectRatio: boolean;
  readonly containWithinAspectRatio: boolean;
  readonly resizeToWidth: number;
  readonly resizeToHeight: number;
  readonly cropperStaticWidth: number;
  readonly cropperStaticHeight: number;
  readonly cropperMinWidth: number;
  readonly cropperMinHeight: number;
  readonly cropperMaxWidth: number;
  readonly cropperMaxHeight: number;
  readonly initialStepSize: number;
  readonly onlyScaleDown: boolean;
  readonly roundCropper: boolean;
  readonly imageQuality: number;
  readonly autoCrop: boolean;
  readonly alignImage: ImageAlignment;
  readonly backgroundColor?: string;
  readonly hideResizeSquares: boolean;
  readonly disabled: boolean;
  readonly canvasRotation: number;
  readonly allowMoveImage: boolean;
}
```

### Brick 2.3: Event Payloads (`models/cropper-events.ts`)

```ts
import { CropperPosition, Dimensions } from './cropper-position';

export interface LoadedImage {
  readonly original: {
    readonly objectUrl: string;
    readonly image: HTMLImageElement;
    readonly size: Dimensions;
  };
  readonly transformed: {
    readonly objectUrl: string;
    readonly image: HTMLImageElement;
    readonly size: Dimensions;
  };
  readonly exifTransform: {
    readonly rotate: number;
    readonly flip: boolean;
  };
}

export interface ImageCroppedEvent {
  readonly blob?: Blob | null;
  readonly base64?: string | null;
  readonly objectUrl?: string | null;
  readonly width: number;
  readonly height: number;
  readonly cropperPosition: CropperPosition;
  readonly imagePosition: CropperPosition;
  readonly offsetImagePosition?: CropperPosition;
}
```

---

## Phase 3: Pure Services (Image Loading, EXIF & Canvas Engine)

### Brick 3.1: EXIF Orientation Utility (`utils/exif-parser.ts`)

* Implement a pure binary `ArrayBuffer` reader that inspects JPEG `0xFFE1` (APP1) markers to extract the EXIF orientation tag (`1` through `8`) without external libraries.
* Map orientation flags (`1..8`) to `{ rotate: 0 | 90 | 180 | 270, flip: boolean }`.

### Brick 3.2: Image Loader & Normalization Service (`services/image-loader.ts`)

Create an injectable service (`@Injectable({ providedIn: 'root' })`) responsible for converting any supported source into a normalized `LoadedImage` object:

* **Input Ingestion:** Support `Event` (from `<input type="file">`), `File`/`Blob`, `Base64` data URI, and remote `URL` (with `crossOrigin = 'anonymous'`).
* **Object URL Lifecycle Management:** Track generated `URL.createObjectURL()` strings and revoke previous URLs on reload or component destroy to prevent memory leaks.
* **Base Transformation Pass:** Apply EXIF orientation + `canvasRotation` (90-degree increments) + `containWithinAspectRatio` padding onto an intermediate canvas so the base image displayed in the DOM is already upright and properly bounded.

### Brick 3.3: Pure Geometry & Constraint Solver (`services/geometry.ts`)

Isolate all math into pure, stateless functions for effortless unit testing:

* **Initial Cropper Placement:** Compute centered default `CropperPosition` respecting `aspectRatio`, `cropperStaticWidth/Height`, and `cropperMaxWidth/Height`.
* **Drag & Resize Delta Calculation:** Given a starting `CropperPosition`, pointer delta `(dx, dy)`, active `ResizeDirection`, container bounds, `maintainAspectRatio`, and min/max pixel constraints (scaled from natural pixels to display pixels), return a clamped, valid `CropperPosition`.
* **Coordinate Mapping:** Convert display-space `CropperPosition` to natural-image-space `CropperPosition` using the ratio `naturalWidth / displayedWidth`.

### Brick 3.4: High-Performance Canvas Crop Engine (`services/crop-engine.ts`)

* **Coordinate Translation:** Map the crop box onto the source image while accounting for `ImageTransform` (`scale`, arbitrary `rotate` in degrees, `flipH`, `flipV`, `translateH`, `translateV`).
* **Output Resizing:** Compute target export dimensions applying `resizeToWidth`, `resizeToHeight`, and `onlyScaleDown`.
* **Background Fill and Round Mask:** If `backgroundColor` is provided or output format does not support alpha (`jpeg`, `bmp`), fill the canvas with that color (defaulting to `#ffffff`) before drawing the image slice. When `roundCropper` is enabled, apply an ellipse clip after resizing so transparent formats retain alpha outside the mask and opaque formats show the configured/default background in the corners.
* **Async Export:** Export via `canvas.toBlob()` (wrapped in a `Promise<Blob | null>`) for optimal main-thread performance, generating an `objectUrl` via `URL.createObjectURL(blob)`, or `canvas.toDataURL()` when `output === 'base64'`.

---

## Phase 4: The Core Signal-Driven Component (`components/image-cropper.ts`)

### Brick 4.1: Component Declaration & Signal Inputs/Outputs

Configure `ImageCropper` (selector: `pos-image-cropper`) with `changeDetection: ChangeDetectionStrategy.OnPush`:

* **Source Inputs:**
  * `imageChangedEvent = input<Event | null>(null)`
  * `imageFile = input<Blob | File | null>(null)`
  * `imageBase64 = input<string | null>(null)`
  * `imageURL = input<string | null>(null)`
* **Configuration Inputs (with defaults & transforms):**
  * `format = input<OutputFormat>('png')`
  * `output = input<OutputType>('blob')`
  * `aspectRatio = input<number>(1)`
  * `maintainAspectRatio = input<boolean, unknown>(true, { transform: booleanAttribute })`
  * `containWithinAspectRatio = input<boolean, unknown>(false, { transform: booleanAttribute })`
  * `resizeToWidth = input<number, unknown>(0, { transform: numberAttribute })`
  * `resizeToHeight = input<number, unknown>(0, { transform: numberAttribute })`
  * `cropperStaticWidth = input<number, unknown>(0, { transform: numberAttribute })`
  * `cropperStaticHeight = input<number, unknown>(0, { transform: numberAttribute })`
  * `cropperMinWidth = input<number, unknown>(0, { transform: numberAttribute })`
  * `cropperMinHeight = input<number, unknown>(0, { transform: numberAttribute })`
  * `cropperMaxWidth = input<number, unknown>(0, { transform: numberAttribute })`
  * `cropperMaxHeight = input<number, unknown>(0, { transform: numberAttribute })`
  * `initialStepSize = input<number, unknown>(3, { transform: numberAttribute })`
  * `onlyScaleDown = input<boolean, unknown>(false, { transform: booleanAttribute })`
  * `roundCropper = input<boolean, unknown>(false, { transform: booleanAttribute })`
  * `imageQuality = input<number, unknown>(92, { transform: numberAttribute })`
  * `autoCrop = input<boolean, unknown>(true, { transform: booleanAttribute })`
  * `alignImage = input<ImageAlignment>('center')`
  * `backgroundColor = input<string | undefined>(undefined)`
  * `hideResizeSquares = input<boolean, unknown>(false, { transform: booleanAttribute })`
  * `disabled = input<boolean, unknown>(false, { transform: booleanAttribute })`
  * `canvasRotation = input<number, unknown>(0, { transform: numberAttribute })`
  * `allowMoveImage = input<boolean, unknown>(false, { transform: booleanAttribute })`
  * `imageAltText = input<string>('')`
  * `cropperFrameAriaLabel = input<string>('Crop photo')`
  * `options = input<Partial<CropperOptions> | undefined>(undefined)`
* **Two-Way Model Signals:**
  * `cropper = model<CropperPosition>({ x1: -100, y1: -100, x2: 10000, y2: 10000 })`
  * `transform = model<ImageTransform>({})`
* **Outputs:**
  * `imageCropped = output<ImageCroppedEvent>()`
  * `imageLoaded = output<LoadedImage>()`
  * `cropperReady = output<Dimensions>()`
  * `startCropImage = output<void>()`
  * `loadImageFailed = output<void>()`

### Brick 4.2: Merged Configuration via `computed()`

Allow individual inputs to seamlessly merge with the bulk `options` patch input using a `computed()` signal:

```ts
protected readonly resolvedConfig = computed<CropperOptions>(() => ({
  format: this.options()?.format ?? this.format(),
  output: this.options()?.output ?? this.output(),
  aspectRatio: this.options()?.aspectRatio ?? this.aspectRatio(),
  maintainAspectRatio: this.options()?.maintainAspectRatio ?? this.maintainAspectRatio(),
  // ... merge all remaining options cleanly
}));
```

### Brick 4.3: Reactive Loading & Resize Observation

* **Source Effect:** Use `effect()` watching `imageChangedEvent()`, `imageFile()`, `imageBase64()`, `imageURL()`, `canvasRotation()`, and `containWithinAspectRatio()`. Cancel stale async image loads via an `AbortController` or request counter signal so rapid file switching never causes race conditions.
* **Responsive Container Observer:** Attach a `ResizeObserver` via `afterNextRender()` and `DestroyRef` to the host/wrapper element so when the browser window resizes, the cropper box scales proportionally relative to the displayed image dimensions.

### Brick 4.4: Public Imperative API

Expose `public async crop(output?: OutputType): Promise<ImageCroppedEvent | null>` so consumers with `autoCrop = false` can query the component using `viewChild.required(ImageCropper)` and trigger cropping on demand.

---

## Phase 5: Interactive Template, Pointer Gestures & Styles

### Brick 5.1: Modern Angular Template (`components/image-cropper.html`)

Construct a clean, semantic DOM structure using built-in control flow (`@if`, `@for`):

```html
<div class="pos-ic-wrapper" [style.text-align]="resolvedConfig().alignImage">
  @if (loadedImage(); as img) {
    <img
      #sourceImage
      class="pos-ic-source-image"
      [src]="img.transformed.objectUrl"
      [alt]="imageAltText()"
      [style.transform]="imageCssTransform()"
      (load)="onImageElementLoaded()"
    />

    <div class="pos-ic-overlay" [style.width.px]="maxSize().width" [style.height.px]="maxSize().height">
      <div
        class="pos-ic-cropper"
        role="region"
        tabindex="0"
        [attr.aria-label]="cropperFrameAriaLabel()"
        [class.pos-ic-round]="resolvedConfig().roundCropper"
        [style.top.px]="cropper().y1"
        [style.left.px]="cropper().x1"
        [style.width.px]="cropperWidth()"
        [style.height.px]="cropperHeight()"
        (pointerdown)="startMove($event, 'move')"
        (keydown)="onKeyDown($event)"
      >
        <div class="pos-ic-move"></div>

        @if (!resolvedConfig().hideResizeSquares && !isStaticSize()) {
          @for (handle of resizeHandles; track handle.direction) {
            <span
              class="pos-ic-resize"
              [class]="handle.cssClass"
              (pointerdown)="startMove($event, handle.direction)"
            >
              <span class="pos-ic-square"></span>
            </span>
          }
        }
      </div>
    </div>
  }
</div>
```

### Brick 5.2: Unified Pointer Gesture Engine & Pinch-to-Zoom

* **Pointer Capture:** On `pointerdown`, call `(event.target as HTMLElement).setPointerCapture(event.pointerId)`. Track active pointers in a `Map<number, PointerEvent>`.
* **Single-Pointer Drag/Resize:** Compute delta from initial pointer coordinates, pass through `Geometry`, and update `this.cropper.set(nextPosition)` (or `this.transform.update(...)` if `allowMoveImage` is active).
* **Multi-Pointer Pinch-to-Zoom:** When `activePointers.size === 2`, calculate the Euclidean distance between the two pointers and proportionally adjust `transform().scale`.
* **Auto-Crop on Release:** Trigger `crop()` automatically on `pointerup` when `resolvedConfig().autoCrop` is `true`.

### Brick 5.3: Keyboard Accessibility (A11y)

* When the `.pos-ic-cropper` region is focused:
  * **Arrow Keys (`ArrowUp`, `ArrowDown`, `ArrowLeft`, `ArrowRight`):** Nudge the cropper position by `stepSize()` pixels (`Shift + Arrow` moves by `stepSize() * 10`).
  * **Numpad / Digit Keys (`1`–`9`):** Dynamically update `stepSize` (matching `ngx-image-cropper` ergonomics).
  * **Focus Ring:** Maintain high-contrast `:focus-visible` outlines for keyboard users.

### Brick 5.4: Themeable CSS Custom Properties (`components/image-cropper.scss`)

Replicate and modernize the CSS variable contract inside `:host`:

```scss
:host {
  --cropper-outline-color: rgba(255, 255, 255, 0.3);
  --cropper-overlay-color: rgba(255, 255, 255, 1);
  --cropper-color: #53535c;
  --cropper-border: 1px solid rgba(255, 255, 255, 0.5);
  --cropper-hover-border: var(--cropper-border);
  --cropper-focus-border: 2px solid dodgerblue;
  --cropper-resize-square-bg: #53535c;
  --cropper-resize-square-border: 1px solid rgba(255, 255, 255, 0.5);
  --cropper-resize-square-hover-bg: var(--cropper-resize-square-bg);
  --cropper-resize-square-hover-border: var(--cropper-resize-square-border);
  --cropper-resize-square-focus-bg: var(--cropper-resize-square-bg);
  --cropper-resize-square-focus-border: var(--cropper-resize-square-border);

  display: flex;
  position: relative;
  user-select: none;
  touch-action: none;
}
```

* Use `box-shadow: 0 0 0 9999px var(--cropper-outline-color)` on `.pos-ic-cropper` (clipped by `overflow: hidden` on `.pos-ic-overlay`) to render the dimmed outer mask with zero extra DOM nodes and hardware-accelerated compositing.

---

## Phase 6: Testing, Documentation & NPM Packaging

### Brick 6.1: Unit & Component Testing (Vitest + Angular TestBed)

* **Pure Geometry & EXIF Tests (`geometry.spec.ts`, `exif-parser.spec.ts`):** Test edge cases ($0 \times 0$ images, extreme aspect ratios like `16:9` vs `1:4`, negative coordinates, EXIF orientations 1–8).
* **Zoneless Component Harness Tests (`image-cropper.spec.ts`):** Configure `TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] })`. Verify signal input updates, two-way `model()` syncing, keyboard navigation, and `ImageCroppedEvent` emission.

### Brick 6.2: Playground Demo App

Build an interactive demo in `projects/playground` showcasing:

* File upload, drag-and-drop, and remote URL loading.
* Live controls for aspect ratios (`1:1`, `4:3`, `16:9`, Free), round cropper toggle, rotation slider, zoom slider, flip H/V buttons, and format selector (`png`, `jpeg`, `webp`).
* Real-time preview of the cropped `objectUrl` and payload metadata (`width`, `height`, `blob.size`).

### Brick 6.3: Build, Package & Release Pipeline

* Verify `public-api.ts` exports only `ImageCropper` and all public TypeScript interfaces/types.
* Run `ng build pos-modern-cropper --configuration production` and inspect `dist/pos-modern-cropper/package.json` (`sideEffects: false`, proper `peerDependencies` for `@angular/core` and `@angular/common`).
* Automate versioning, changelog generation, and `npm publish` via GitHub Actions.
