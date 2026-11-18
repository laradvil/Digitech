export type StringNumber = `${number}`;
export type ExtractEnum<Record> = Record[keyof Record];
export type ExtractStringEnum<Record> = Record[keyof Record] | (string & {});
export type PartialRecord<
  KeyOrEnum extends string | number | symbol,
  V,
> = Partial<Record<KeyOrEnum, string>> & { [key: string]: V };
