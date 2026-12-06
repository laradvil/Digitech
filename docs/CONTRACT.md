# Project Posisu Development Contract

## Verification Ownership

- Feature implementation does not include build, lint, or test execution.
- After implementation, leave verification and the checklist confirmation to the local developer.
- Only mark a checklist item complete after the developer reports local build, lint, and test results that pass.
- Preserve existing behavior and targeted console verification requirements.

## Implementation Standards

### Angular

- Follow Angular 22 standalone-component patterns and current project conventions.
- Prefer signals and computed values for reactive state.
- Keep components focused, lazy where established by the feature architecture, and provider-neutral at repository boundaries.
- Reuse existing feature, UI, domain, and data-access abstractions before introducing new ones.
- Preserve mobile-first responsive behavior, keyboard navigation, visible focus, accessibility announcements, and reduced-motion support.

### Tailwind CSS

- Prefer Tailwind CSS v4 utilities for layout, spacing, sizing, typography, responsive behavior, and interaction states.
- Use Tailwind-first styling, but keep component CSS only for selectors, pseudo-elements, animation, or integrations that utilities cannot express cleanly.
- Do not construct class names through string interpolation.
- Maintain loose (Steam Big Picture mode) and compact density compatibility.

### TypeScript

- Keep strict TypeScript types and infer types from Zod schemas where applicable.
- Prefer `unknown` over `any`, narrow error values safely, and avoid unnecessary assertions.
- Use discriminated unions and focused interfaces for UI/repository state when they improve narrowing.
- Keep provider implementations behind existing abstract repository contracts.

### Zod

- Validate external and provider-boundary input with Zod `safeParse()` or existing `parseOrThrow` helpers.
- Export both Zod schemas and inferred types for shared contracts.
- Keep validation messages and shape definitions centralized in shared domain modules.
- Do not validate the same value repeatedly across one operation unless the boundary requires independent trust enforcement.

## Design System

- Use existing `--pos-*` and `--mat-sys-*` CSS tokens before introducing custom values.
- Reuse semantic accent colors: `kaya`, `sange`, `yasha`, `radiance`, and `dagon`.
- Reuse shared UI components and existing console UI primitives before creating new equivalents.
- Reuse shared directives such as `PosToneDirective`, `PosCyberSurfaceDirective`, `PosInteractiveCardDirective`, and `PosCascadeItemDirective` for recurring design behavior.
- Preserve the existing Steam Big Picture/cyberpunk terminal visual direction and do not scatter raw brand or status colors.
- Keep custom CSS scoped and limited to genuinely specialized behavior.

## Image Upload Contract

### Configurable Image Editor

Consumers may pass an `ImageEditorConfig` to the reusable image editor:

- `acceptedFormats`: supported browser MIME types.
- `maxSourceBytes`: maximum selected source size.
- `maxUploadBytes`: maximum processed upload size.
- `aspectPresets`: typed preset identifiers, labels, and width/height ratios.
- `resizePresets`: optional exact export dimensions; selecting one updates the preview ratio and exported canvas size.
- `output`: maximum output dimension, MIME format, and encoding quality.

Use `DEFAULT_IMAGE_EDITOR_CONFIG` for the product/category baseline. Validate
consumer configuration with `ImageEditorConfigSchema` before processing or
uploading. The editor must keep crop preview and exported dimensions aligned.

The crop preview is an accessible pointer and keyboard positioning surface:

- Mouse and touch use pointer capture and direct drag-to-position behavior.
- Arrow keys adjust horizontal and vertical position.
- Shift + Arrow Key uses a larger keyboard step.
- Home resets crop position; Reset Crop restores the baseline aspect and position.
- Pointer and keyboard controls remain disabled while processing or uploading.

Flip and mirror transforms are export transforms and are mirrored in the
preview. Horizontal and vertical flips compose before encoding, and `Reset Crop`
clears both transforms.

The provider-neutral image upload flow uses `@lib/shared-domain` types.

### ImageUploadProgress

```ts
export type ImageUploadProgress = {
  stage: 'processing' | 'uploading' | 'complete';
  progress: number;
};
```

- `progress` is an integer between `0` and `100`.
- `processing` represents client-side crop and resize work.
- `uploading` represents repository upload work.
- `complete` represents a successful upload at `100`.
- `ImageUploadProgressSchema` validates progress events at the shared domain boundary.

### ImageUploadOptions

```ts
export interface ImageUploadOptions {
  signal?: AbortSignal;
  onProgress?: (progress: ImageUploadProgress) => void;
}
```

- `signal` cancels an in-progress upload when supported by the repository adapter.
- `onProgress` receives staged, provider-neutral progress events.
- Upload controls must allow cancel, retry after failure, and accessible processing/upload status.
- Repository implementations must remain provider-neutral and must not expose browser-only behavior through the repository contract.

### Image tags

`ImageTag` is provider-neutral metadata with a stable ID, display name, and
validated six-digit hex color. `ImageTagRepo` lists and creates tags and updates
their colors; `ImagePresetRepo.updateTags()` assigns a set of existing tag IDs
to an image. Implementations must enforce the same image-management
authorization as image uploads and reject unknown tag IDs. Older persisted tags
without a color receive the default tag color when restored. Tag IDs and colors
belong to image metadata and must not affect `imagePath` or the Storage object
key. A Firebase adapter can store tag metadata alongside image records in
Firestore while keeping uploaded objects in Storage. Untagged legacy images
remain valid, and existing mock folder records are migrated to tags when
restoring the persisted mock database without changing their existing object
paths.

```ts
abstract list(): Promise<ImageTag[]>;
abstract create(input: ImageTagInput): Promise<ImageTag>;
abstract updateColor(id: Id, input: ImageTagColorInput): Promise<ImageTag>;
abstract updateTags(id: Id, input: ImagePresetTagsInput): Promise<ImagePreset>;
```

### ImageStorageRepo

```ts
abstract upload(
  input: ImageUploadInput,
  options?: ImageUploadOptions,
): Promise<ImageAsset>;
```

- `upload()` validates `ImageUploadInput` at the provider boundary.
- Adapters must support staged progress and abort behavior where applicable.
- Existing `resolve()` and `remove()` contracts remain provider-neutral.
