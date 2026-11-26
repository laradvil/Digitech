export type ExtractStringEnum<Record> = Record[keyof Record] | (string & {});

/**
 * A key selector used to determine uniqueness among items.
 * Can be a property name on `T` (or any string key) or a function returning a unique identifier.
 */
export type UniqueKeySelector<T> =
  | keyof T
  | (string & {})
  | ((item: T) => unknown);

export type KeyableProp<T> = T extends object
  ? { [P in keyof T]: T[P] extends PropertyKey ? P : never }[keyof T]
  : never;

export type KeyOf<T, K extends PropertyKey> =
  T extends Record<K, infer V> ? Extract<V, PropertyKey> : never;

type EntityMapMode = 'strict' | 'optional' | 'patch' | 'readonly';

export type EntityMap<
  T extends object,
  K extends KeyableProp<T> = KeyableProp<T>,
  Mode extends EntityMapMode = 'optional',
> = Mode extends 'strict'
  ? Record<KeyOf<T, K>, T>
  : Mode extends 'optional'
    ? Partial<Record<KeyOf<T, K>, T>>
    : Mode extends 'patch'
      ? Partial<Record<KeyOf<T, K>, Partial<T>>>
      : Readonly<Record<KeyOf<T, K>, Readonly<T>>>;
