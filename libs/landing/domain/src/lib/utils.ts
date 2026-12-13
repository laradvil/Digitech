import { Content, ContentSchema } from './content.schema';
/**
 * Validates untrusted or seed landing content bundles at the boundary.
 */
export function parseContent(raw: unknown): Content {
  const result = ContentSchema.safeParse(raw);
  if (!result.success) {
    throw new Error(
      `Invalid landing content bundle: ${result.error.issues
        .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
        .join('; ')}`,
    );
  }
  return result.data;
}
