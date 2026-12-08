# Translation Catalog Policy

**Status:** Phase 10I contract and Phase 10J mock implementation
**Audience:** Console developers and repository implementers
**Scope:** Workspace translation overrides layered over bundled Transloco catalogs

This policy defines the data boundary for translation catalog management.
Mock mode implements it with browser-local persistence; production persistence
remains part of the production integration work.

## Catalog scope and locales

Catalog scopes are stable feature areas that mostly align with the console
menus. Shared UI copy keeps a `common` scope; shell navigation and sign-in copy
remain in `shell`. The closed scope set is:

| Scope | Content |
| --- | --- |
| `common` | Shared controls, dialogs, and common labels used across menus |
| `orders` | Orders and payment workflows |
| `reports` | Transaction history and report summaries |
| `dashboard` | Role-aware workspace analytics |
| `products` | Product catalog |
| `categories` | Product categories |
| `gallery` | Image gallery and image-specific labels |
| `users` | Workspace user provisioning and lifecycle |
| `settings` | Personal settings |
| `access-admin` | Workspace role and grant administration |
| `shell` | Navigation, authentication, and lockscreen |

These are catalog-editor scopes, not necessarily Transloco runtime namespace
names. Bundled root copy is split into feature-area files, and the Users page
uses its own English and Indonesian catalog. A scope must have a bundled base
catalog before it can be edited or published. Add future scopes to the shared
schema only alongside their bundled defaults; arbitrary namespace creation is
not supported.

Supported locales are `en` and `id`, matching the application's
`availableLangs`. A locale addition requires a bundled catalog and an explicit
update to the shared locale schema and Transloco configuration.

An override is identified by `(workspaceId, scope, locale)`. It contains a
partial nested catalog; it cannot create keys or change a string leaf into an
object or vice versa. Plural/select branches remain nested objects with string
leaves.

## Authorization and workspace boundary

Catalog management reads, draft saves, publishing, reset operations, and
history reads require an active global `ADMIN` with `translations:manage`.
Workspace `OWNER` accounts cannot manage catalogs, even if a role grant is
misconfigured. The repository must revalidate the signed-in actor and
permission for every operation.

Every override and history event is scoped to the actor's active workspace.
Callers cannot select another workspace in a request. A global `ADMIN` uses
`ws-default` until the multi-workspace switcher is implemented. Runtime
published-catalog reads require an active session and return only overrides
from that session's active workspace; they do not require management
permission because all workspace users need the translated UI.

## Draft, publish, runtime merge, and reset

Saving edits writes a draft. It does not change what users see. Publishing
promotes the current draft to the published override; runtime loads never
expose draft values. A publish with no draft is rejected.

At runtime, deep-merge the published override for the active workspace and
locale over the bundled catalog for the same scope and locale. Nested objects
merge recursively; a supplied string replaces its bundled string. Omitted
keys retain the bundled value. The existing Transloco English fallback
continues to apply when a translation is missing in the selected locale.
Overrides never merge across workspaces, scopes, or locales.

Reset to default removes the workspace's draft and published override for that
scope and locale. The next runtime load uses the bundled catalog. Reset does
not change bundled files or another workspace's override.

## Validation

Validate the scope, locale, nested catalog shape, and metadata with the shared
Zod schemas. Before a draft can be saved or published, compare each supplied
leaf path against the bundled catalog for that exact scope and locale:

- Every path must already exist in the bundled catalog.
- Each override leaf must replace a string leaf, preserving the bundled
  catalog's object structure.
- The override must contain exactly the same `{{placeholder}}` names, including
  repeated occurrences, as the bundled string at that path. Whitespace inside
  braces does not change a placeholder name.
- Unmatched or malformed double-brace placeholders are rejected.
- Empty or malformed catalog data is rejected at the repository boundary.

The same validator is used for draft save and publish. Bundled catalogs are
the validation reference, so drafts cannot silently become incompatible after
an unrelated workspace publishes a value.

## Change history

Every successful draft save, publish, and reset appends a history event. Events
are immutable and include `id`, `workspaceId`, `scope`, `locale`, `actorId`,
action, revision, changed key paths, a human-readable summary, and timestamp.
History is retained when an override is reset. Failed validation or denied
operations do not create events.

History queries are limited to the active workspace and require the same
ADMIN authorization as catalog management. The repository contract exposes
published runtime reads separately from ADMIN-only management reads and writes.

## Shared contract locations

- Schemas, inferred types, and placeholder validation:
  `libs/shared/domain/src/lib/translation-catalog.ts`
- Provider-neutral repository API:
  `libs/console/data-access/src/lib/repos/translation-catalog.repo.ts`
- Mock persistence, runtime merge integration, and editor:
  `libs/console/data-access/src/lib/mock-data/repos/mock-translation-catalog.repo.ts`,
  `apps/console/src/app/console-transloco-loader.ts`, and
  `libs/console/feature/settings/src/lib/translation-catalog-editor`
