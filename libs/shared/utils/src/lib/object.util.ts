import { EntityMap, KeyableProp, KeyOf, UniqueKeySelector } from './type.util';

export class ObjectUtil {
  static copy = <T>(value: T): T => structuredClone(value);

  /**
   * Pick one random item from item list
   */
  static randomFrom = <T>(value: readonly T[]): T => {
    return value[Math.floor(Math.random() * value.length)];
  };

  /**
   * Converts an array of items into a string-keyed entity map.
   *
   * @template T - The type of items in the source array.
   * @template K - Key of T to the entity identifier
   * @param items - The source array of items to index.
   * @param args - Function that extracts a unique string key from each item.
   * @returns An object mapping each extracted string key to its corresponding item.
   *
   * @example
   * const users = [
   *   { id: "u1", name: "Injoker" },
   *   { id: "u2", name: "Traxex" },
   * ] as const;
   * const userMap = arrayToEntityMap(users, (user) => user.id);
   * {
   *   u1: { id: "u1", name: "Injoker" },
   *   u2: { id: "u2", name: "Traxex" }
   * }
   */
  static arrayToEntityMap<
    T extends object,
    K extends KeyableProp<T> = 'id' extends KeyableProp<T>
      ? 'id'
      : KeyableProp<T>,
  >(
    items: readonly T[],
    ...args: 'id' extends KeyableProp<T>
      ? [objectKey?: (item: T) => KeyOf<T, K>]
      : [objectKey: (item: T) => KeyOf<T, K>]
  ): EntityMap<T, K> {
    const objectKey =
      args[0] ?? ((item: T) => (item as Record<'id', KeyOf<T, K>>).id);
    const entityMap: EntityMap<T, K> = Object.create(null);
    for (const item of items) {
      const key = objectKey(item);
      entityMap[key] = item;
    }
    return entityMap;
  }

  /**
   * Converts a string-keyed entity map back into an array of items.
   *
   * Notice:
   * - Uses `Object.values()` rather than a raw `for...in` loop so prototype properties
   *   are never accidentally included.
   * - Does not mutate the original entity map.
   *
   * @template T - The type of items stored in the entity map.
   * @param entityMap - The entity map to convert back into an array.
   * @returns An array containing all values from the entity map.
   *
   * @example
   * const backToArray = entityMapToArray(userMap);
   * // [{ id: "u1", name: "Traxex" }, { id: "u2", name: "Injoker" }]
   */
  static entityMapToArray<T extends object>(entityMap: EntityMap<T>): T[] {
    return Object.values(entityMap);
  }

  /**
   * Selects a random subset of items from a list, optionally enforcing uniqueness by a key or selector.
   *
   * Behavior & practices:
   * - **Non-mutating:** Never mutates the input `items` array.
   * - **Deduplication first:** When `key` is provided, duplicate items are removed (keeping the first
   *   occurrence) *before* sampling so that `count` represents distinct items rather than shrinking
   *   after collisions.
   * - **Bounds clamping:** Safely clamps `count` between `0` and the available item pool length.
   * - **Unbiased sampling:** Uses a partial Fisher–Yates shuffle for uniform probability distribution
   *   without sorting bias.
   *
   * @template T - The type of elements in the source array.
   * @param items - The source list of items to sample from.
   * @param count - The maximum number of random items to return. Clamped to `[0, pool.length]`.
   * @param key - Optional property name (e.g., `"id"`) or mapper function (e.g., `(x) => x.id`)
   *              used to ensure returned items are unique.
   * @returns A new array containing up to `count` randomly selected items.
   *
   * @example
   * // 1. Basic random selection without uniqueness filtering
   * randomFromList([1, 2, 3, 4, 5], 2);
   * // => e.g. [4, 1]
   *
   * @example
   * // 2. Unique selection by object property name
   * const users = [
   *   { id: "u1", name: "Maya" },
   *   { id: "u1", name: "Maya (Duplicate)" },
   *   { id: "u2", name: "Rafi" },
   *   { id: "u3", name: "Sari" },
   * ];
   * randomFromList(users, 2, "id");
   * // => e.g. [{ id: "u3", name: "Sari" }, { id: "u1", name: "Maya" }]
   *
   * @example
   * // 3. Unique selection using a key mapper function
   * randomFromList(users, 5, (user) => user.id.toLowerCase());
   * // => All 3 unique users in random order (clamped to available unique items)
   */
  static randomFromList<T>(
    items: readonly T[],
    count: number,
    key?: UniqueKeySelector<T>,
  ): T[] {
    if (items.length === 0 || count <= 0) {
      return [];
    }
    // build the candidate pool, deduplicating if a key or selector function is provided
    let pool: T[];
    if (key !== undefined) {
      const seen = new Set<unknown>();
      pool = [];
      const getKey =
        typeof key === 'function'
          ? key
          : (item: T) =>
              item !== null && typeof item === 'object'
                ? (item as Record<string, unknown>)[key as string]
                : item;
      for (const item of items) {
        const identifier = getKey(item);
        if (!seen.has(identifier)) {
          seen.add(identifier);
          pool.push(item);
        }
      }
    } else {
      pool = [...items];
    }
    // clamp requested count to the available pool size
    const targetCount = Math.min(Math.floor(count), pool.length);
    // partial fisher–yates shuffle for unbiased o(n) random selection
    for (let i = 0; i < targetCount; i++) {
      const randomIndex = i + Math.floor(Math.random() * (pool.length - i));
      const temp = pool[i];
      pool[i] = pool[randomIndex];
      pool[randomIndex] = temp;
    }
    return pool.slice(0, targetCount);
  }
}
