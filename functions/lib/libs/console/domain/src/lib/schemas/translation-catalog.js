"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TranslationCatalogHistoryQuerySchema = exports.TranslationCatalogHistoryEventSchema = exports.TranslationCatalogHistoryActionSchema = exports.TranslationCatalogOverrideSchema = exports.TranslationCatalogDraftInputSchema = exports.TranslationCatalogDataSchema = exports.TranslationCatalogNodeSchema = exports.TranslationCatalogLocaleSchema = exports.TRANSLATION_CATALOG_LOCALES = exports.TranslationCatalogScopeSchema = exports.TRANSLATION_CATALOG_SCOPES = void 0;
exports.validateTranslationCatalogPlaceholders = validateTranslationCatalogPlaceholders;
const zod_1 = require("zod");
const date_1 = require("./date");
const id_1 = require("./id");
const workspace_1 = require("./workspace");
/** Editable feature-area catalog scopes, backed by bundled defaults. */
exports.TRANSLATION_CATALOG_SCOPES = [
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
];
exports.TranslationCatalogScopeSchema = zod_1.z.enum(exports.TRANSLATION_CATALOG_SCOPES);
/** Keep aligned with `provideTransloco({ availableLangs })`. */
exports.TRANSLATION_CATALOG_LOCALES = ['en', 'id'];
exports.TranslationCatalogLocaleSchema = zod_1.z.enum(exports.TRANSLATION_CATALOG_LOCALES);
const TranslationCatalogKeySchema = zod_1.z
    .string()
    .min(1)
    .refine((key) => key !== '__proto__' && key !== 'constructor' && key !== 'prototype', { message: 'Unsafe translation key.' });
/** Supports nested Transloco keys and plural/select branches whose leaves are strings. */
exports.TranslationCatalogNodeSchema = zod_1.z.lazy(() => zod_1.z.union([
    zod_1.z.string(),
    zod_1.z.record(TranslationCatalogKeySchema, exports.TranslationCatalogNodeSchema),
]));
exports.TranslationCatalogDataSchema = zod_1.z
    .record(TranslationCatalogKeySchema, exports.TranslationCatalogNodeSchema)
    .refine((catalog) => Object.keys(catalog).length > 0, {
    message: 'A translation catalog override must include at least one key.',
});
exports.TranslationCatalogDraftInputSchema = zod_1.z.object({
    scope: exports.TranslationCatalogScopeSchema,
    locale: exports.TranslationCatalogLocaleSchema,
    values: exports.TranslationCatalogDataSchema,
});
exports.TranslationCatalogOverrideSchema = zod_1.z
    .object({
    id: id_1.IdSchema,
    workspaceId: workspace_1.WorkspaceIdSchema,
    scope: exports.TranslationCatalogScopeSchema,
    locale: exports.TranslationCatalogLocaleSchema,
    draft: exports.TranslationCatalogDataSchema.nullable(),
    published: exports.TranslationCatalogDataSchema.nullable(),
    revision: zod_1.z.int().min(1),
    updatedAt: date_1.ISODateSchema,
    updatedBy: id_1.IdSchema,
    publishedAt: date_1.ISODateSchema.nullable(),
    publishedBy: id_1.IdSchema.nullable(),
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
            message: 'Published timestamp and actor must both be present or absent.',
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
exports.TranslationCatalogHistoryActionSchema = zod_1.z.enum([
    'DRAFT_SAVED',
    'PUBLISHED',
    'RESET_TO_DEFAULT',
]);
exports.TranslationCatalogHistoryEventSchema = zod_1.z.object({
    id: id_1.IdSchema,
    workspaceId: workspace_1.WorkspaceIdSchema,
    scope: exports.TranslationCatalogScopeSchema,
    locale: exports.TranslationCatalogLocaleSchema,
    actorId: id_1.IdSchema,
    action: exports.TranslationCatalogHistoryActionSchema,
    revision: zod_1.z.int().min(1),
    changedKeys: zod_1.z.array(zod_1.z.string().min(1)),
    summary: zod_1.z.string().trim().min(1).max(500),
    timestamp: date_1.ISODateSchema,
});
exports.TranslationCatalogHistoryQuerySchema = zod_1.z.object({
    scope: exports.TranslationCatalogScopeSchema.optional(),
    locale: exports.TranslationCatalogLocaleSchema.optional(),
    action: exports.TranslationCatalogHistoryActionSchema.optional(),
});
/**
 * Validates a partial catalog against the matching bundled catalog. Overrides
 * may replace existing string leaves only and must preserve interpolation
 * placeholders exactly, including repeated occurrences.
 */
function validateTranslationCatalogPlaceholders(bundled, override) {
    const issues = [];
    const visit = (base, candidate, path) => {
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
function samePlaceholders(left, right) {
    const placeholders = (value) => [...value.matchAll(/{{\s*([\w.-]+)\s*}}/g)].map((match) => match[1]).sort();
    const leftPlaceholders = placeholders(left);
    const rightPlaceholders = placeholders(right);
    return (leftPlaceholders.length === rightPlaceholders.length &&
        leftPlaceholders.every((placeholder, index) => placeholder === rightPlaceholders[index]));
}
function hasMalformedPlaceholders(value) {
    const withoutPlaceholders = value.replace(/{{\s*[\w.-]+\s*}}/g, '');
    return (withoutPlaceholders.includes('{{') || withoutPlaceholders.includes('}}'));
}
//# sourceMappingURL=translation-catalog.js.map