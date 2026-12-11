import { z } from 'zod';

export type RepoErrorCode =
  | 'UNKNOWN'
  | 'NOT_FOUND'
  | 'FORBIDDEN'
  | 'UNAUTHENTICATED'
  | 'VALIDATION'
  | 'CONFLICT';

export class RepoError extends Error {
  constructor(
    readonly code: RepoErrorCode,
    message: string,
    readonly details: string[] = [],
  ) {
    super(message);
    this.name = 'RepositoryError';
  }
}

export function parseOrThrowRepoError<S extends z.ZodType>(
  schema: S,
  data: unknown,
): z.output<S> {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new RepoError(
      'VALIDATION',
      'Validation failed',
      result.error.issues.map(
        (i) => `${i.path.join('.') || '(root)'}: ${i.message}`,
      ),
    );
  }
  return result.data;
}
