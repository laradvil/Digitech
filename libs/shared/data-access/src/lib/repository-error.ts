import { z } from 'zod';

export type RepositoryErrorCode =
  | 'UNKNOWN'
  | 'NOT_FOUND'
  | 'FORBIDDEN'
  | 'UNAUTHENTICATED'
  | 'VALIDATION'
  | 'CONFLICT';

export class RepositoryError extends Error {
  constructor(
    readonly code: RepositoryErrorCode,
    message: string,
    readonly details: string[] = [],
  ) {
    super(message);
    this.name = 'RepositoryError';
  }
}

export function parseOrThrow<S extends z.ZodType>(
  schema: S,
  data: unknown,
): z.output<S> {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new RepositoryError(
      'VALIDATION',
      'Validation failed',
      result.error.issues.map(
        (i) => `${i.path.join('.') || '(root)'}: ${i.message}`,
      ),
    );
  }
  return result.data;
}
