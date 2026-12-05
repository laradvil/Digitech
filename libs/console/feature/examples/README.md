# Console Examples and Image Cropper Playground

The `/examples` route hosts reusable UI examples and the interactive image
cropper Playground. The Playground uses the shared cropper package and lets
developers inspect source loading, crop controls, output metadata, theme
behavior, and host-level CSS custom-property overrides.

Keep cropper implementation in `libs/shared/ui/image-cropper`; this feature is
only its demo and must not become a dependency of the reusable library.
