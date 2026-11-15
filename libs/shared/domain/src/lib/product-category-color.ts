export const PRODUCT_CATEGORY_COLOR_IDS = [
  'cyan',
  'violet',
  'emerald',
  'rose',
  'amber',
  'blue',
  'mocha',
] as const;

export const PRODUCT_CATEGORY_COLORS = {
  cyan: { start: '#06b6d4', end: '#2563eb' },
  violet: { start: '#9333ea', end: '#4f46e5' },
  emerald: { start: '#10b981', end: '#0d9488' },
  rose: { start: '#f43f5e', end: '#dc2626' },
  amber: { start: '#f59e0b', end: '#ea580c' },
  blue: { start: '#3b82f6', end: '#1d4ed8' },
  mocha: { start: '#795548', end: '#4e342e' },
} as const;

export type ProductCategoryColor = keyof typeof PRODUCT_CATEGORY_COLORS;
