import { z } from "zod";

export const ISODateSchema = z.iso.datetime({ offset: true });
export type ISODate = z.infer<typeof ISODateSchema>;
