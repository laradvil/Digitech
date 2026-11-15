// Module boundary rules for @nx/enforce-module-boundaries.

const AGNOSTIC_BANNED = [
  "@angular/*",
  "@nestjs/*",
  "rxjs",
  "rxjs/*",
  "firebase",
  "firebase/*",
  "firebase-admin",
  "firebase-admin/*",
  "firebase-functions",
  "firebase-functions/*",
];

export const depConstraints = [
  // scope: who may depend on whom
  { sourceTag: "scope:shared", onlyDependOnLibsWithTags: ["scope:shared"] },
  {
    sourceTag: "scope:console",
    onlyDependOnLibsWithTags: ["scope:console", "scope:shared"],
  },
  {
    sourceTag: "scope:api",
    onlyDependOnLibsWithTags: ["scope:api", "scope:console", "scope:shared"],
  },

  // type: direction of dependencies (apps may use anything, so type:app has no rule)
  { sourceTag: "type:util", onlyDependOnLibsWithTags: ["type:util"] },
  { sourceTag: "type:core", onlyDependOnLibsWithTags: ["type:util"] },
  {
    sourceTag: "type:domain",
    onlyDependOnLibsWithTags: ["type:domain", "type:util"],
  },
  {
    sourceTag: "type:content",
    onlyDependOnLibsWithTags: ["type:content", "type:domain", "type:util"],
  },
  {
    sourceTag: "type:ui",
    onlyDependOnLibsWithTags: ["type:core", "type:ui", "type:domain", "type:util"],
  },
  {
    sourceTag: "type:data-access",
    onlyDependOnLibsWithTags: ["type:data-access", "type:content", "type:domain", "type:util"],
  },
  // features never import other features
  {
    sourceTag: "type:feature",
    onlyDependOnLibsWithTags: [
      "type:core",
      "type:feature", // not sure about this
      "type:ui",
      "type:data-access",
      "type:domain",
      "type:util",
    ],
  },
  // mocks are imported by apps (dev config) only
  {
    sourceTag: "type:mock",
    onlyDependOnLibsWithTags: [
      "type:mock",
      "type:data-access",
      "type:content",
      "type:domain",
      "type:util",
    ],
  },
  // platform: what a lib may import from npm and from other libs
  {
    sourceTag: "platform:agnostic",
    onlyDependOnLibsWithTags: ["platform:agnostic"],
    bannedExternalImports: AGNOSTIC_BANNED,
  },
  {
    sourceTag: "platform:web",
    onlyDependOnLibsWithTags: ["platform:agnostic", "platform:web"],
    bannedExternalImports: ["@nestjs/*", "firebase-admin", "firebase-admin/*"],
  },
  {
    sourceTag: "platform:node",
    onlyDependOnLibsWithTags: ["platform:agnostic", "platform:node"],
    bannedExternalImports: ["@angular/*"],
  },

  {
    sourceTag: "surface:console",
    notDependOnLibsWithTags: ["surface:landing"],
  },
  {
    sourceTag: "surface:landing",
    notDependOnLibsWithTags: ["surface:console"],
  },
];
