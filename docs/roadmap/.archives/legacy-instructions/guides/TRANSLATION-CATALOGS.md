# Translation Catalog Guide — Development Mode

Bundled English and Indonesian catalogs provide the defaults. In development
mode, an authorized global `ADMIN` can also draft and publish workspace-specific
overrides from **Settings → Translation**. Published overrides apply only to
the active workspace and locale. Production translation management is outside
this guide and will be documented separately.

### Catalog files and scopes

Use the catalog scope that owns the UI copy:

| Scope          | Bundled files                                               | Main content                                        |
| -------------- | ----------------------------------------------------------- | --------------------------------------------------- |
| `common`       | `apps/console/public/i18n/catalogs/common/{en,id}.json`     | Shared labels, authentication copy, and image tools |
| `orders`       | `apps/console/public/i18n/catalogs/orders/{en,id}.json`     | Orders and payment                                  |
| `products`     | `apps/console/public/i18n/catalogs/products/{en,id}.json`   | Product catalog                                     |
| `categories`   | `apps/console/public/i18n/catalogs/categories/{en,id}.json` | Product categories                                  |
| `gallery`      | `apps/console/public/i18n/catalogs/gallery/{en,id}.json`    | Image gallery                                       |
| `users`        | `apps/console/public/i18n/users/{en,id}.json`               | User provisioning and lifecycle                     |
| `settings`     | `apps/console/public/i18n/settings/{en,id}.json`            | Personal settings and the catalog editor            |
| `shell`        | `apps/console/public/i18n/shell/{en,id}.json`               | Navigation, sign-in, and lock screen                |
| `access-admin` | `apps/console/public/i18n/access-admin/{en,id}.json`        | Role and grant administration                       |

The first five catalogs keep their existing `console.*` key trees in their
files. The other four files contain their scope's values at the file root; the
loader places them under the runtime namespace. When adding a key, preserve the
shape already used by that scope instead of adding an extra wrapper object.

### How to add a bundled translation

1. Identify the owning scope from the table above. Shared labels belong in
   `common`; avoid adding the same key independently to several feature files.
2. Add the key at the correct nested path in both `en.json` and `id.json` for
   that scope. Keep the English and Indonesian key structures aligned.
3. Use the same interpolation placeholders in both values and in any workspace
   override, such as `{{name}}` or `{{count}}`. Keep repeated placeholders
   repeated.
4. Reference the key using the existing namespace convention. For example,
   Orders UI uses `console.orders.*`, while shell UI uses `shell.*` and user
   management uses `users.*`.
5. Refresh the development console and exercise the affected UI in both
   languages. The app's language selector is under **Settings → General**.

### How to draft and publish a workspace translation

1. Sign in as a global `ADMIN` with `translations:manage` and open
   **Settings → Translation**. Workspace owners cannot manage translation
   catalogs.
2. Select the catalog scope and locale (`en` or `id`). The editor loads the
   bundled defaults and any saved workspace draft or published override.
3. Edit the JSON values. Keep every key in the bundled catalog, preserve its
   object/string shape, and retain the exact interpolation placeholder names.
4. Select **Save draft**. The draft is saved for the active workspace but does
   not change the translations users see.
5. Open the **Change history** tab to review recorded draft, publish, and reset
   actions for the selected scope and locale.
6. Return to **Catalog editor** and select **Publish** to make the saved draft
   active for that workspace and locale. The console refreshes its catalogs.

### How to reset a workspace catalog to its bundled defaults

1. In **Settings → Translation**, select the scope and locale to reset.
2. Select **Reset to defaults** and confirm the action.
3. The workspace's draft and published override for that scope and locale are
   removed. The bundled catalog is used on the next runtime load; other
   workspaces and locales are unchanged.
4. Open **Change history** to confirm the reset event. Resetting does not erase
   earlier history.

### How to add a catalog scope

Only add a scope when the feature has bundled defaults for both supported
locales. A scope must be connected everywhere the closed catalog list is
declared:

1. Add the scope to `TRANSLATION_CATALOG_SCOPES` in
   `libs/shared/domain/src/lib/translation-catalog.ts`.
2. Add its English and Indonesian bundled files under the appropriate
   `apps/console/public/i18n/` path.
3. Add the scope to the root and workspace-scope loader lists in
   `libs/console/core/src/lib/transloco-loader.ts`,
   `apps/console/src/app/console-transloco-loader.ts`, and
   `libs/console/feature/shell/src/lib/workspace-translation-catalog.service.ts`.
   Keep its runtime namespace consistent with the feature's existing key paths.
4. Add a translated scope label under
   `settings.translationCatalogEditor.scopes` in both Settings catalogs.
5. Confirm both locale files have matching key structure and that catalog
   validation uses the new scope's bundled files as defaults.

### Development storage and authorization notes

- Mock overrides and catalog history are stored in this browser's local
  storage. Clearing browser storage removes them.
- Each operation revalidates the signed-in global `ADMIN` and the
  `translations:manage` grant at the repository boundary. Hiding the Settings
  category is only the UI gate; it is not the authorization boundary.
- Runtime reads expose only published overrides for the authenticated user's
  active workspace. Drafts are never applied to the runtime catalog.
- See the [archived Phase 10 translation policy](../../legacy-checklist/.archives/07-phase-10.md)
  for the former scope, validation, authorization, merge, and history decisions.
