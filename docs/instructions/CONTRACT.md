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
- Angular Material is the binding default for interactive and focusable UI. Use Material for buttons, icon buttons, inputs, text areas, selects, checkboxes, toggles, radio controls, date pickers, menus, paginators, tabs, expansion panels, progress indicators, snackbars, and dialogs.
- Native HTML controls may only be used for a specific browser primitive that Material cannot express cleanly, or as an implementation detail inside an existing Material control. Do not implement an equivalent standalone native control or substitute native controls for Material form-field infrastructure.
- Use `matFormField`/`matInput` for text, number, search, and quantity fields; `mat-checkbox` for binary attestations and verification; `mat-select` or `mat-radio-button` for Material selection controls; and `matButton`/`matIconButton` for actions.
- Keep Tailwind CSS for layout, spacing, typography, sizing, responsive behavior, and density utilities. Do not reproduce Material control styling with raw borders, shadows, focus rings, or custom native control states.
- Dialog and overlay behavior must use Angular Material `MatDialog`; route pages must use Angular routing and must not be replaced with an ad-hoc overlay.

### Angular Material Component Baseline

- Every new or replaced interactive screen must declare and use the specific Material modules it needs in its standalone imports.
- Material form fields must use stable labels and Angular signal forms or reactive forms for validation state.
- Material checkboxes and radio controls must expose visible labels and remain keyboard operable.
- Material date pickers, menus, paginator, tabs, and expansion panels must preserve their Material keyboard and screen-reader behavior.
- Loading states must use `mat-progress-spinner`, `mat-progress-bar`, or established shared loading primitives instead of custom interactive controls.
- Custom CSS may adjust geometry or overlay integration, but must not override control semantics or replace Material focus, hover, ripple, disabled, or validation behavior.
- New Material controls must remain compatible with compact/loose density, visible focus, reduced motion, and the existing `--pos-*` and `--mat-sys-*` token system.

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

## Access Control Contract

- The shipped mock baseline uses the closed `UserRoleSchema` enum and a static capability map. Phase 10 replaces that baseline with validated provider-neutral roles, resources, actions, grants, and user-role assignments; remove parallel static and dynamic authorization sources after migration.
- Define the supported resource/action vocabulary and grant precedence explicitly. Default to deny, revalidate the actor and effective grants at trusted repository/provider boundaries, and do not treat route guards or hidden controls as authorization.
- `RoleAccessService` and `*posAccessFor` remain UI conveniences, but must consume the shared authorization evaluator. Route guards, stores, and repository/provider boundaries must independently enforce the same effective policy.
- Decide whether assignments and grants are global or workspace-scoped, whether built-in roles can be edited, how custom roles work, and which invariants cannot be overridden before finalizing schemas or persistence.
- Access administration must be limited to authorized workspace administrators, prevent self-escalation and removal of the last authorized administrator, and record role/grant changes. Define the concrete approval and audit model in Phase 10.
- Preserve cashier order ownership as an object-level data boundary even when roles and grants are configurable. Seed the current CASHIER/ADMIN/OWNER access matrix, including Today-only cashier Orders access and separate image reading/management, while explicitly identifying non-overridable invariants.
- Widgets are resources with explicit eligibility grants. A user may select only widgets they can access; widget selections and associated user-specific state must belong to that user, and losing a grant must block both rendering and data access.
- Personal Settings (General, UI/UX, and Widgets) remain available to every role. Language and currency preferences are personal and belong to General. Workspace Access is restricted to authorized ADMIN/OWNER identities. The Translation category edits the current app's catalogs and is restricted to ADMIN; enforce this at trusted repository/provider boundaries, not only in the UI.
- Persist role/resource/action grants as required by the approved Phase 10 dynamic access model. Do not allow arbitrary client-defined resources or actions unless explicitly approved; define the supported catalog and grant model as part of the contract.

## Design System

- Use existing `--pos-*` and `--mat-sys-*` CSS tokens before introducing custom values.
- Reuse semantic accent colors: `kaya`, `sange`, `yasha`, `radiance`, and `dagon`.
- Reuse shared UI components and existing console UI primitives before creating new equivalents.
- Reuse shared directives such as `PosToneDirective`, `PosCyberSurfaceDirective`, `PosInteractiveCardDirective`, and `PosCascadeItemDirective` for recurring design behavior.
- Preserve the existing Steam Big Picture/cyberpunk terminal visual direction and do not scatter raw brand or status colors.
- Keep custom CSS scoped and limited to genuinely specialized behavior.

### Routed New Order Flow

- The cashier New Order workflow is a routed feature page at `/terminal/orders/new`, not the default Orders-page modal entry.
- The Orders feature requires `orders.read`; `/terminal/orders/new` requires `orders.write`.
- Owners have read-only access and may use all Orders filters; cashiers are restricted to the Today date filter.
- Only users with `orders.write` may create, pay, or cancel orders. Cashier writes must also be restricted to orders assigned to that cashier. The New Order route must remain guarded even though owners can access the parent Orders route.
- The Orders-page **New order** action must navigate to the routed page through Angular Router.
- Keep existing dialogs for narrowly scoped confirmation, payment, and receipt workflows. They must not become the New Order page shell.
- The routed page must own cart, customer, discount, validation, pending-order save, and draft-discard state. It must not initiate payment or order cancellation.
- Creating an order always saves it as `PENDING`, assigns it to the authenticated cashier, and returns the cashier to the pending/active Orders list, where the new order is discoverable.
- Payment and order cancellation may only be initiated from the pending/active Orders list. Do not expose either action in the New Order flow or on paid/canceled order views.
- If payment is canceled or fails, the order remains pending and the cashier returns to or stays on the pending/active list to retry.
- The route remains inside the existing Orders feature and must not introduce a separate role or repository boundary.
- Navigation, browser refresh, route leave, and discard behavior must preserve or deliberately clear the draft according to the approved Phase 9B checklist.
- Present eligible products as touch-friendly cards with an obvious add-to-cart action and Angular Material ripple feedback. Cards/actions must remain keyboard accessible.
- Provide category filters as selectable capsules, following the active Products page's Material chip pattern, with a suitable small-screen layout. Selecting any specific category deselects **All categories**; selecting **All categories** clears specific filters.
- Use a Material expansion panel for the cart. It starts expanded on desktop and collapsed on mobile; its header shows the current total cart-item quantity aligned to the trailing/right side.
- On mobile, place the cart panel before product search and results so the cart is immediately available at the top of the page.
- Keep order totals visible outside the expandable cart contents, and keep the Cancel and Save as Pending actions available near the top of the page.
- Pair each quantity input with accessible Material decrement/increment buttons positioned side by side next to the field. Respect minimum quantity and current product stock when enabling or applying those controls.
- Preserve the Steam Big Picture feel through generous touch targets and density-aware spacing, and the cyberpunk feel through shared semantic accents and restrained token-based glow. Do not introduce raw brand colors or unbounded glow effects.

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
