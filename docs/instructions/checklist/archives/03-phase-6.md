# Checklist: Phase 6 — Image Upload and Image Model

- [x] Add a reusable image-upload control for browser file selection and drag/drop
- [x] Support image preview before upload
- [x] Validate file type and maximum file size in both UI and mock repository boundaries
- [x] Add crop controls with aspect-ratio presets for product and category images
- [x] Add resize controls and produce a normalized output size
- [x] Add zoom, pan, and reset behavior for crop preview
- [x] Add cancel/retry/upload-progress states and semantic notification feedback
- [x] Simulate upload latency and failure through mock data configuration
- [x] Store uploaded mock files in local browser storage or a deterministic mock blob model
- [x] Generate crop/resize metadata consistently without losing the original selected source
- [x] Extend image mock repositories with create/upload/remove contracts behind the existing provider abstraction

### Image model migration

- [x] Replace or supplement `url`/`imageUrl` fields with a clearer canonical `imagePath`
- [x] Define whether `imagePath` stores a relative asset path, blob key, Firebase Storage path, or provider-neutral identifier
- [x] Add image dimensions, MIME type, original name, and optional thumbnail path if needed
- [x] Keep `imagePath` provider-neutral so Firebase, HTTP, and mock implementations can satisfy the same repository contract
- [x] Define an explicit display URL resolver rather than scattering URL interpretation through components
- [x] Introduce migration/compatibility support while existing mock seeds and `imageUrl` fields are in use
- [x] Update products, categories, image presets, and image picker dialogs to consume `imagePath`
- [x] Remove legacy `url`/`imageUrl` fields only after all UI, seed, and repository surfaces have migrated

**Exit criteria:** selecting, cropping, resizing, and mock-uploading an image works end to end, and no feature depends on a backend-specific display URL for its source model.

### Potential Follow-On — Configurable Image Editor UI Library

Explore this as a reusable custom UI library after the current upload flow is stable; it is an expansion, not a prerequisite for the Phase 6 exit criteria.

- [x] Define a typed configuration API for accepted formats, crop aspect presets, output dimensions, size limits, and output format/quality
- [x] Support direct drag-to-position crop adjustment with consistent mouse, touch, and keyboard controls
- [x] Add configurable crop and resize presets while keeping the preview and exported image in sync
- [x] Support horizontal/vertical flip and mirror operations; define whether mirror is a preview-only mode or an export transform
- [x] Provide reset and undo behavior for crop, resize, flip, and mirror adjustments
- [x] Package the editor as a reusable UI library that accepts configuration and callbacks without depending on feature data-access implementations
- [x] Verify accessibility, reduced-motion behavior, responsive layouts, and stable geometry while processing/upload states change

### Potential Follow-On — Shared Image Gallery

Product and category image fields now select from existing presets only. The previous inline uploader has been removed. A dedicated Images route now provides the central place to manage reusable assets. Image-consuming flows should be able to upload a new image or select an existing gallery image without duplicating image-management UI.

- [x] Add a dedicated Images route and navigation entry for the shared gallery
- [x] Provide a central gallery for browsing and managing uploaded images
- [x] Define provider-neutral image tags with stable IDs on image metadata, independent of storage object paths
- [x] Create and browse tags with case-insensitive duplicate protection and management-role authorization
- [x] Filter and count tagged and untagged images while preserving legacy image records
- [x] Assign and remove tags on existing images; apply the selected tag to uploads and retain it on retry
- [x] Persist tag metadata in the mock data layer, migrate legacy mock folders, and keep Firebase Storage paths independent of tags
- [x] Test tag creation, authorization, duplicate handling, assignment/removal, migration, and gallery filtering
- [x] Let product, category, and other image consumers choose only from existing image. Uploads and resize only from Image Gallery menu.
- [x] Keep clearing an image from a record separate from deleting the shared gallery asset; define how references are handled before deletion
