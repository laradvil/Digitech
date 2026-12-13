/**
 * Module boundary rules for @nx/enforce-module-boundaries.
 *
 * TAGGING
 * - Give every project one type, one scope and one platform tag.
 * - Add a surface tag only if the project belongs to one frontend.
 * - Feature NAMES are open-ended (name the lib whatever the feature is); they are
 * - not listed here. A feature lib is simply tagged type:feature.
 *
 * HOW NX EVALUATES
 * - Every rule whose sourceTag matches a project applies, and a dependency must
 * - pass ALL of them. So each list only contains tags from its own dimension.
 *
 * The only allowed values. Add new ones here first, then give them a rule.
 */
const TAG_VALUES = {
  /**
   * ===========================================================================
   * type: which layer the project is. Controls the direction of dependencies.
   * ===========================================================================
   */
  type: [
    /**
     * The deployable application. Bootstraps and wires up, holds no logic.
     * Uses:    shell, util
     * Used by: nothing
     */
    'app',

    /**
     * Composition root of an app: routes, providers, layout. Puts features together.
     * Uses:    feature, data-access, ui, domain, core, util
     * Used by: app
     */
    'shell',

    /**
     * One user-facing capability (pages, smart components, its orchestration).
     * Features never import each other; share code by moving it to a lower layer.
     * Uses:    data-access, ui, domain, core, util
     * Used by: shell
     */
    'feature',

    /**
     * Talks to the outside world: API/database clients, repositories, state.
     * Uses:    data-access, content, domain, core, util
     * Used by: shell, feature, data-access
     */
    'data-access',

    /**
     * Fake data, repo, services, etc
     * Uses:    data-access, content, domain, core, util
     * Used by: shell, feature, data-access
     */
    'mock',

    /**
     * Reusable presentational components. No data fetching.
     * Uses:    ui, domain, core, util
     * Used by: shell, feature, ui
     */
    'ui',

    /**
     * Authored content: copy, static data, content definitions.
     * Uses:    content, domain, util
     * Used by: data-access, content
     */
    'content',

    /**
     * Business models, types and pure business rules.
     * uses:    domain, util
     * used by: shell, feature, data-access, ui, content, domain
     */
    'domain',

    /**
     * App-wide foundations: configuration, logging, error handling and the like.
     * Uses:    core, util
     * Used by: shell, feature, data-access, ui, core
     */
    'core',

    /**
     * Small generic helpers with no business knowledge.
     * Uses:    util
     * Used by: every layer
     */
    'util',
  ],

  /**
   * ===========================================================================
   * scope: who owns the project. Keeps product areas apart.
   * ===========================================================================
   */
  scope: [
    /**
     * The console product.
     * Uses:    console, shared
     * Used by: console, api
     */
    'console',

    /**
     * The landing site.
     * Uses:    landing, shared
     * Used by: landing
     */
    'landing',

    /**
     * The backend. It serves the console, so it may reuse console libs.
     * Uses:    api, console, shared
     * Used by: api
     */
    'api',

    /**
     * Code that belongs to no single product.
     * Uses:    shared
     * Used by: every scope
     */
    'shared',
  ],

  /**
   * ===========================================================================
   * platform: where the code can run.
   * =========================================================================
   */
  platform: [
    /**
     * Plain TypeScript that runs anywhere: no Angular, NestJS, RxJS or Firebase.
     * Uses:    agnostic
     * Used by: agnostic, web, node
     */
    'agnostic',

    /**
     * Runs in the browser. No NestJS, firebase-admin or firebase-functions.
     * Uses:    agnostic, web
     * Used by: web
     */
    'web',

    /**
     * Runs on the server. No Angular.
     * Uses:    agnostic, node
     * Used by: node
     */
    'node',
  ],

  /**
   * ===========================================================================
   * surface: which frontend the project is designed for. Unlike scope, it also
   * separates libs inside scope:shared (e.g. a shared console-styled ui lib).
   * leave it off for neutral libs. The bans also cover indirect dependencies.
   * ===========================================================================
   */
  surface: [
    // Built for the console UI. Never depends on surface:landing.
    'console',

    // Built for the landing UI. Never depends on surface:console.
    'landing',
  ],
};

const SERVER_ONLY = [
  '@nestjs/*',
  'firebase-admin',
  'firebase-admin/*',
  'firebase-functions',
  'firebase-functions/*',
];

const AGNOSTIC_BANNED = [
  ...SERVER_ONLY,
  '@angular/*',
  'rxjs',
  'rxjs/*',
  'firebase',
  'firebase/*',
];

export const depConstraints = [
  // type
  {
    sourceTag: 'type:app',
    onlyDependOnLibsWithTags: ['type:shell', 'type:util'],
  },
  {
    sourceTag: 'type:shell',
    onlyDependOnLibsWithTags: [
      'type:core',
      'type:domain',
      'type:data-access',
      'type:feature',
      'type:mock',
      'type:ui',
      'type:util',
    ],
  },
  {
    sourceTag: 'type:feature',
    onlyDependOnLibsWithTags: [
      'type:domain',
      'type:core',
      'type:data-access',
      'type:ui',
      'type:util',
    ],
  },
  {
    sourceTag: 'type:data-access',
    onlyDependOnLibsWithTags: [
      'type:core',
      'type:domain',
      // 'type:data-access',
      'type:content',
      'type:util',
    ],
  },
  {
    sourceTag: 'type:mock',
    onlyDependOnLibsWithTags: [
      'type:core',
      'type:domain',
      'type:data-access',
      'type:content',
      'type:util',
    ],
  },
  {
    sourceTag: 'type:ui',
    onlyDependOnLibsWithTags: [
      'type:domain',
      'type:core',
      'type:ui',
      'type:util',
    ],
  },
  {
    sourceTag: 'type:content',
    onlyDependOnLibsWithTags: ['type:content', 'type:domain', 'type:util'],
  },
  {
    sourceTag: 'type:domain',
    onlyDependOnLibsWithTags: ['type:domain', 'type:util'],
  },
  {
    sourceTag: 'type:core',
    onlyDependOnLibsWithTags: ['type:core', 'type:util'],
  },
  {
    sourceTag: 'type:util',
    onlyDependOnLibsWithTags: ['type:util'],
  },

  // scope
  {
    sourceTag: 'scope:console',
    onlyDependOnLibsWithTags: ['scope:console', 'scope:shared'],
  },
  {
    sourceTag: 'scope:landing',
    onlyDependOnLibsWithTags: ['scope:landing', 'scope:shared'],
  },
  {
    sourceTag: 'scope:api',
    onlyDependOnLibsWithTags: ['scope:api', 'scope:console', 'scope:shared'],
  },
  {
    sourceTag: 'scope:shared',
    onlyDependOnLibsWithTags: ['scope:shared'],
  },

  // platform
  {
    sourceTag: 'platform:agnostic',
    onlyDependOnLibsWithTags: ['platform:agnostic'],
    bannedExternalImports: AGNOSTIC_BANNED,
  },
  {
    sourceTag: 'platform:web',
    onlyDependOnLibsWithTags: ['platform:web', 'platform:agnostic'],
    bannedExternalImports: SERVER_ONLY,
  },
  {
    sourceTag: 'platform:node',
    onlyDependOnLibsWithTags: ['platform:node', 'platform:agnostic'],
    bannedExternalImports: ['@angular/*'],
  },

  // surface
  // TODO: deprecate surface
  {
    sourceTag: 'surface:console',
    notDependOnLibsWithTags: ['surface:landing'],
  },
  {
    sourceTag: 'surface:landing',
    notDependOnLibsWithTags: ['surface:console'],
  },
];

/**
 * Guard: fail loudly on duplicates, and on tags that are not in TAG_VALUES
 * (typos such as 'scope.util'). This checks the rules above, not the tags in
 * project.json.
 * -- NOTE: These guards will run on each linting task
 */
const findDuplicates = (items) => [
  ...new Set(items.filter((item, i) => items.indexOf(item) !== i)),
];

const assertNoDuplicates = (items, where) => {
  const duplicates = findDuplicates(items);
  if (duplicates.length > 0) {
    throw new Error(`Duplicate "${duplicates.join('", "')}" in ${where}`);
  }
};

for (const [dimension, values] of Object.entries(TAG_VALUES)) {
  assertNoDuplicates(values, `TAG_VALUES.${dimension}`);
}

const ALLOWED_TAGS = new Set(
  Object.entries(TAG_VALUES).flatMap(([dimension, values]) =>
    values.map((value) => `${dimension}:${value}`),
  ),
);

assertNoDuplicates(
  depConstraints.map((rule) => rule.sourceTag),
  'sourceTag (merge these rules)',
);

for (const rule of depConstraints) {
  for (const key of ['onlyDependOnLibsWithTags', 'notDependOnLibsWithTags']) {
    assertNoDuplicates(rule[key] ?? [], `${key} of rule "${rule.sourceTag}"`);
  }

  const used = [
    rule.sourceTag,
    ...(rule.onlyDependOnLibsWithTags ?? []),
    ...(rule.notDependOnLibsWithTags ?? []),
  ];
  for (const tag of used) {
    if (!ALLOWED_TAGS.has(tag)) {
      throw new Error(`Unknown tag "${tag}" in rule for "${rule.sourceTag}"`);
    }
  }
}
