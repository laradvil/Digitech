import { z } from "zod";

export const ImagePresetSchema = z.object({
  label: z.string(),
  url: z.string().optional(),
});

export type ImagePreset = z.infer<typeof ImagePresetSchema>;
