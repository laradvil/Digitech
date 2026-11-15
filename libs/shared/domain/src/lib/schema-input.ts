/**
 * - Every schema has a matching type: `RunSchema` -> `Run` (the parsed OUTPUT shape).
 *   Use `SchemaInput<typeof RunSchema>` for the INPUT shape (fields with defaults are optional),
 *   which is handy for typing mock data and Angular forms.
 */
import { z } from "zod";

export type SchemaInput<S extends z.ZodType> = z.input<S>;
