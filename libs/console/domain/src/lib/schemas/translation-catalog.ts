import { z } from 'zod';

import { ISODateSchema } from './date';
import { IdSchema } from './id';
import { WorkspaceIdSchema } from './workspace';

/** Editable feature-area catalog scopes, backed by bundled defaults. */
export const TRANSLATION_CATALOG_SCOPES = [
  'common',
  'orders',
  'reports',
  'dashboard',
  'products',
  'categories',
  'gallery',
  'users',
  'settings',
  'shell',
  'access-admin',
] as const;
export const TranslationCatalogScopeSchema = z.enum(TRANSLATION_CATALOG_SCOPES);
export type TranslationCatalogScope = z.infer<
  typeof TranslationCatalogScopeSchema
>;

/** Keep aligned with `provideTransloco({ availableLangs })`. */
export const TRANSLATION_CATALOG_LOCALES = ['en', 'id'] as const;
export const TranslationCatalogLocaleSchema = z.enum(
  TRANSLATION_CATALOG_LOCALES,
);
export type TranslationCatalogLocale = z.infer<
  typeof TranslationCatalogLocaleSchema
>;

export type TranslationCatalogNode =
  | string
  | { readonly [key: string]: TranslationCatalogNode };

const TranslationCatalogKeySchema = z
  .string()
  .min(1)
  .refine(
    (key) =>
      key !== '__proto__' && key !== 'constructor' && key !== 'prototype',
    { message: 'Unsafe translation key.' },
  );

/** Supports nested Transloco keys and plural/select branches whose leaves are strings. */
export const TranslationCatalogNodeSchema: z.ZodType<TranslationCatalogNode> =
  z.lazy(() =>
    z.union([
      z.string(),
      z.record(TranslationCatalogKeySchema, TranslationCatalogNodeSchema),
    ]),
  );

export const TranslationCatalogDataSchema = z
  .record(TranslationCatalogKeySchema, TranslationCatalogNodeSchema)
  .refine((catalog) => Object.keys(catalog).length > 0, {
    message: 'A translation catalog override must include at least one key.',
  });
export type TranslationCatalogData = z.infer<
  typeof TranslationCatalogDataSchema
>;

export const TranslationCatalogDraftInputSchema = z.object({
  scope: TranslationCatalogScopeSchema,
  locale: TranslationCatalogLocaleSchema,
  values: TranslationCatalogDataSchema,
});
export type TranslationCatalogDraftInput = z.infer<
  typeof TranslationCatalogDraftInputSchema
>;

export const TranslationCatalogOverrideSchema = z
  .object({
    id: IdSchema,
    workspaceId: WorkspaceIdSchema,
    scope: TranslationCatalogScopeSchema,
    locale: TranslationCatalogLocaleSchema,
    draft: TranslationCatalogDataSchema.nullable(),
    published: TranslationCatalogDataSchema.nullable(),
    revision: z.int().min(1),
    updatedAt: ISODateSchema,
    updatedBy: IdSchema,
    publishedAt: ISODateSchema.nullable(),
    publishedBy: IdSchema.nullable(),
  })
  .superRefine((catalog, context) => {
    if (catalog.draft === null && catalog.published === null) {
      context.addIssue({
        code: 'custom',
        message: 'A catalog override must have a draft or published value.',
        path: ['draft'],
      });
    }
    if ((catalog.publishedAt === null) !== (catalog.publishedBy === null)) {
      context.addIssue({
        code: 'custom',
        message:
          'Published timestamp and actor must both be present or absent.',
        path: ['publishedAt'],
      });
    }
    if ((catalog.published === null) !== (catalog.publishedAt === null)) {
      context.addIssue({
        code: 'custom',
        message: 'Published content must have publication metadata.',
        path: ['published'],
      });
    }
  });
export type TranslationCatalogOverride = z.infer<
  typeof TranslationCatalogOverrideSchema
>;

export type PublishedTranslationCatalogOverride = Pick<
  TranslationCatalogOverride,
  | 'id'
  | 'workspaceId'
  | 'scope'
  | 'locale'
  | 'published'
  | 'revision'
  | 'updatedAt'
  | 'updatedBy'
  | 'publishedAt'
  | 'publishedBy'
> & { readonly published: TranslationCatalogData };

export const TranslationCatalogHistoryActionSchema = z.enum([
  'DRAFT_SAVED',
  'PUBLISHED',
  'RESET_TO_DEFAULT',
]);
export type TranslationCatalogHistoryAction = z.infer<
  typeof TranslationCatalogHistoryActionSchema
>;

export const TranslationCatalogHistoryEventSchema = z.object({
  id: IdSchema,
  workspaceId: WorkspaceIdSchema,
  scope: TranslationCatalogScopeSchema,
  locale: TranslationCatalogLocaleSchema,
  actorId: IdSchema,
  action: TranslationCatalogHistoryActionSchema,
  revision: z.int().min(1),
  changedKeys: z.array(z.string().min(1)),
  summary: z.string().trim().min(1).max(500),
  timestamp: ISODateSchema,
});
export type TranslationCatalogHistoryEvent = z.infer<
  typeof TranslationCatalogHistoryEventSchema
>;

export const TranslationCatalogHistoryQuerySchema = z.object({
  scope: TranslationCatalogScopeSchema.optional(),
  locale: TranslationCatalogLocaleSchema.optional(),
  action: TranslationCatalogHistoryActionSchema.optional(),
});
export type TranslationCatalogHistoryQuery = z.infer<
  typeof TranslationCatalogHistoryQuerySchema
>;

export type TranslationCatalogValidationIssue = {
  readonly path: string;
  readonly code:
    | 'unknown-key'
    | 'shape-mismatch'
    | 'invalid-placeholder'
    | 'placeholder-mismatch';
};

/**
 * Validates a partial catalog against the matching bundled catalog. Overrides
 * may replace existing string leaves only and must preserve interpolation
 * placeholders exactly, including repeated occurrences.
 */
export function validateTranslationCatalogPlaceholders(
  bundled: TranslationCatalogData,
  override: TranslationCatalogData,
): TranslationCatalogValidationIssue[] {
  const issues: TranslationCatalogValidationIssue[] = [];

  const visit = (
    base: TranslationCatalogNode | undefined,
    candidate: TranslationCatalogNode,
    path: readonly string[],
  ): void => {
    const keyPath = path.join('.');
    if (typeof candidate === 'string') {
      if (base === undefined) {
        issues.push({ path: keyPath, code: 'unknown-key' });
        return;
      }
      if (typeof base !== 'string') {
        issues.push({ path: keyPath, code: 'shape-mismatch' });
        return;
      }
      if (hasMalformedPlaceholders(candidate)) {
        issues.push({ path: keyPath, code: 'invalid-placeholder' });
        return;
      }
      if (!samePlaceholders(base, candidate)) {
        issues.push({ path: keyPath, code: 'placeholder-mismatch' });
      }
      return;
    }

    if (base === undefined) {
      issues.push({ path: keyPath, code: 'unknown-key' });
      return;
    }
    if (typeof base === 'string') {
      issues.push({ path: keyPath, code: 'shape-mismatch' });
      return;
    }

    for (const [key, value] of Object.entries(candidate)) {
      visit(base[key], value, [...path, key]);
    }
  };

  for (const [key, value] of Object.entries(override)) {
    visit(bundled[key], value, [key]);
  }
  return issues;
}

function samePlaceholders(left: string, right: string): boolean {
  const placeholders = (value: string) =>
    [...value.matchAll(/{{\s*([\w.-]+)\s*}}/g)].map((match) => match[1]).sort();
  const leftPlaceholders = placeholders(left);
  const rightPlaceholders = placeholders(right);
  return (
    leftPlaceholders.length === rightPlaceholders.length &&
    leftPlaceholders.every(
      (placeholder, index) => placeholder === rightPlaceholders[index],
    )
  );
}

function hasMalformedPlaceholders(value: string): boolean {
  const withoutPlaceholders = value.replace(/{{\s*[\w.-]+\s*}}/g, '');
  return (
    withoutPlaceholders.includes('{{') || withoutPlaceholders.includes('}}')
  );
}
