import type { TemplateRef, Type } from '@angular/core';
import { z } from 'zod';

export const PosPopoverPlacementSchema = z.enum([
  'top',
  'right',
  'bottom',
  'left',
]);
export type PosPopoverPlacement = z.infer<typeof PosPopoverPlacementSchema>;

export const PosPopoverTriggerSchema = z.enum([
  'click',
  'hover',
  'hint',
  'noop',
]);
export type PosPopoverTrigger = z.infer<typeof PosPopoverTriggerSchema>;

export const PosPopoverThemeSchema = z.enum([
  'auto',
  'system',
  'light',
  'dark',
]);
export type PosPopoverTheme = z.infer<typeof PosPopoverThemeSchema>;

export const PosPopoverRoleSchema = z.enum([
  'dialog',
  'tooltip',
  'region',
  'menu',
  'listbox',
]);
export type PosPopoverRole = z.infer<typeof PosPopoverRoleSchema>;

export type PosPopoverContent =
  | string
  | TemplateRef<unknown>
  | Type<unknown>
  | null
  | undefined;

export interface PosPopoverSize {
  readonly width: number;
  readonly height: number;
}

export type PosPopoverResizeDirection =
  | 'n'
  | 'e'
  | 's'
  | 'w'
  | 'ne'
  | 'se'
  | 'sw'
  | 'nw';

/**
 * Supported `--pos-popover-*` CSS custom properties forwarded from the host
 * element (and its ancestors) into the CDK overlay surface.
 */
export const POS_POPOVER_CSS_TOKENS = [
  '--pos-popover-surface',
  '--pos-popover-foreground',
  '--pos-popover-muted',
  '--pos-popover-border',
  '--pos-popover-border-color',
  '--pos-popover-accent',
  '--pos-popover-on-accent',
  '--pos-popover-accent-soft',
  '--pos-popover-radius',
  '--pos-popover-padding',
  '--pos-popover-shadow',
  '--pos-popover-z-index',
  '--pos-popover-min-width',
  '--pos-popover-max-width',
  '--pos-popover-min-height',
  '--pos-popover-max-height',
  '--pos-popover-handle-color',
  '--pos-popover-focus-ring',
  '--pos-popover-font-family',
] as const;
