export class ObjectUtil {
  static copy = <T>(value: T): T => structuredClone(value);
}
