export class ObjectUtil {
  static copy = <T>(value: T): T => structuredClone(value);
  static randomFrom = <T>(value: readonly T[]) => {
    return value[Math.floor(Math.random() * value.length)];
  };
}
