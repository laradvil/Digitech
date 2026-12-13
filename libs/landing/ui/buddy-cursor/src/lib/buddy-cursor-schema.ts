import { z } from 'zod';

export const BuddyCursorTriggerSchema = z.object({
  name: z.string().trim().min(1),
  emoji: z.string().trim().min(1),
  message: z.string().trim().min(1),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
});

export type BuddyCursorTrigger = z.infer<typeof BuddyCursorTriggerSchema>;

export const BuddyCursorConfigSchema = z.object({
  variant: z.enum(['emoji', 'chat', 'name']),
  label: z.string().trim().min(1),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  textColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
});

export type BuddyCursorConfig = z.infer<typeof BuddyCursorConfigSchema>;
