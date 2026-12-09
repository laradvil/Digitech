import { z } from 'zod';

export const LandingLocaleSchema = z.enum(['en', 'id']);

/**
 * @deprecated: set this to global domain
 */
export type LandingLocale = z.infer<typeof LandingLocaleSchema>;

export const LandingCursorConfigSchema = z.object({
  variant: z.enum(['emoji', 'chat', 'name']),
  label: z.string().trim().min(1),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  textColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
});

export type LandingCursorConfig = z.infer<typeof LandingCursorConfigSchema>;

export const LandingBuddyPersonaSchema = z.object({
  name: z.string().trim().min(1),
  emoji: z.string().trim().min(1),
  message: z.string().trim().min(1),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
});

export type LandingBuddyPersona = z.infer<typeof LandingBuddyPersonaSchema>;

export const LandingLinkTargetSchema = z.enum(['anchor', 'route', 'external']);

export type LandingLinkTarget = z.infer<typeof LandingLinkTargetSchema>;

export const LandingNavLinkSchema = z.object({
  id: z.string().trim().min(1),
  label: z.string().trim().min(1),
  href: z.string().trim().min(1),
  target: LandingLinkTargetSchema,
});

export type LandingNavLink = z.infer<typeof LandingNavLinkSchema>;

export const LandingCtaActionSchema = z.object({
  label: z.string().trim().min(1),
  sublabel: z.string().trim().min(1).optional(),
  href: z.string().trim().min(1),
  target: LandingLinkTargetSchema,
});

export type LandingCtaAction = z.infer<typeof LandingCtaActionSchema>;

export const LandingNavSchema = z.object({
  brandLabel: z.string().trim().min(1),
  links: z.array(LandingNavLinkSchema).min(1),
  cta: LandingCtaActionSchema,
});

export type LandingNav = z.infer<typeof LandingNavSchema>;

export const LandingHeroPersonaSchema = z.object({
  initial: z.string().trim().min(1).max(2),
  name: z.string().trim().min(1),
  contextLabel: z.string().trim().min(1),
  accentHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  statusNote: z.string().trim().min(1),
});

export type LandingHeroPersona = z.infer<typeof LandingHeroPersonaSchema>;

export const LandingHeroSchema = z.object({
  wordmarkPrefix: z.string().trim().min(1),
  wordmarkSuffix: z.string().trim().min(1),
  accessibleTitle: z.string().trim().min(1),
  taglineLead: z.string().trim().min(1),
  taglineTail: z.string().trim().min(1),
  subtitle: z.string().trim().min(1),
  cta: LandingCtaActionSchema,
  platformNote: z.string().trim().min(1),
  stageAriaLabel: z.string().trim().min(1),
  personas: z.tuple([LandingHeroPersonaSchema, LandingHeroPersonaSchema]),
  caption: z.string().trim().min(1),
});

export type LandingHero = z.infer<typeof LandingHeroSchema>;

export const LandingStatementSchema = z.object({
  lead: z.string().trim().min(1),
  highlightPhrase: z.string().trim().min(1),
  tail: z.string().trim().min(1),
  secondaryLine: z.string().trim().min(1),
});

export type LandingStatement = z.infer<typeof LandingStatementSchema>;

export const LandingHowItWorksStepSchema = z.object({
  stepNumber: z.number().int().positive(),
  title: z.string().trim().min(1),
  description: z.string().trim().min(1),
  sceneKey: z.enum(['install', 'orders', 'reports']),
  buddyChat: z.string().trim().min(1),
  buddyEmoji: z.string().trim().min(1),
});

export type LandingHowItWorksStep = z.infer<typeof LandingHowItWorksStepSchema>;

export const LandingHowItWorksSchema = z.object({
  title: z.string().trim().min(1),
  steps: z.array(LandingHowItWorksStepSchema).length(3),
});

export type LandingHowItWorks = z.infer<typeof LandingHowItWorksSchema>;

export const LandingHighlightSlideKeySchema = z.enum([
  'solo',
  'friends',
  'everyone',
]);

export type LandingHighlightSlideKey = z.infer<
  typeof LandingHighlightSlideKeySchema
>;

export const LandingHighlightPillSchema = z.object({
  id: z.string().trim().min(1),
  label: z.string().trim().min(1),
  previewTitle: z.string().trim().min(1),
  previewCaption: z.string().trim().min(1),
});

export type LandingHighlightPill = z.infer<typeof LandingHighlightPillSchema>;

export const LandingHighlightSlideSchema = z.object({
  key: LandingHighlightSlideKeySchema,
  eyebrow: z.string().trim().min(1),
  accentHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  headline: z.string().trim().min(1),
  description: z.string().trim().min(1),
  pills: z.array(LandingHighlightPillSchema).min(3),
});

export type LandingHighlightSlide = z.infer<typeof LandingHighlightSlideSchema>;

export const LandingUseCaseSlugSchema = z.enum([
  'fast-counter',
  'multi-store',
  'shift-reports',
  'custom-access',
  'visual-catalogs',
  'bilingual-ops',
  'cyber-ergonomics',
]);

export type LandingUseCaseSlug = z.infer<typeof LandingUseCaseSlugSchema>;

export const LandingUseCaseItemSchema = z.object({
  slug: LandingUseCaseSlugSchema,
  title: z.string().trim().min(1),
  description: z.string().trim().min(1),
  readMoreLabel: z.string().trim().min(1),
  href: z.string().trim().min(1),
  accentHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
});

export type LandingUseCaseItem = z.infer<typeof LandingUseCaseItemSchema>;

export const LandingUseCasesSchema = z.object({
  eyebrow: z.string().trim().min(1),
  title: z.string().trim().min(1),
  items: z.array(LandingUseCaseItemSchema).min(1),
});

export type LandingUseCases = z.infer<typeof LandingUseCasesSchema>;

export const LandingJournalPostSchema = z.object({
  slug: z.string().trim().min(1),
  category: z.string().trim().min(1),
  author: z.string().trim().min(1),
  readTime: z.string().trim().min(1),
  title: z.string().trim().min(1),
  publishedAt: z.string().trim().min(1),
  publishedIso: z.string().trim().min(1),
  cardColorHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  href: z.string().trim().min(1),
});

export type LandingJournalPost = z.infer<typeof LandingJournalPostSchema>;

export const LandingJournalSchema = z.object({
  eyebrow: z.string().trim().min(1),
  title: z.string().trim().min(1),
  readAllLabel: z.string().trim().min(1),
  readAllHref: z.string().trim().min(1),
  posts: z.array(LandingJournalPostSchema).length(3),
});

export type LandingJournal = z.infer<typeof LandingJournalSchema>;

export const LandingFaqItemSchema = z.object({
  id: z.string().trim().min(1),
  question: z.string().trim().min(1),
  answer: z.string().trim().min(1),
  linkLabel: z.string().trim().min(1).optional(),
  linkHref: z.string().trim().min(1).optional(),
  defaultOpen: z.boolean().optional(),
});

export type LandingFaqItem = z.infer<typeof LandingFaqItemSchema>;

export const LandingUseCaseStorySchema = z.object({
  slug: LandingUseCaseSlugSchema,
  title: z.string().trim().min(1),
  summary: z.string().trim().min(1),
  accentHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  steps: z
    .array(
      z.object({
        title: z.string().trim().min(1),
        description: z.string().trim().min(1),
      }),
    )
    .length(3),
  questions: z
    .array(
      z.object({
        question: z.string().trim().min(1),
        answer: z.string().trim().min(1),
      }),
    )
    .min(2),
  relatedSlugs: z.array(LandingUseCaseSlugSchema).min(2).max(2),
});

export type LandingUseCaseStory = z.infer<typeof LandingUseCaseStorySchema>;

export const LandingFaqSchema = z.object({
  title: z.string().trim().min(1),
  items: z.array(LandingFaqItemSchema).min(1),
});

export type LandingFaq = z.infer<typeof LandingFaqSchema>;

export const LandingFinalCtaSchema = z.object({
  title: z.string().trim().min(1),
  subtitle: z.string().trim().min(1),
  primaryCta: LandingCtaActionSchema,
  secondaryCta: LandingCtaActionSchema,
});

export type LandingFinalCta = z.infer<typeof LandingFinalCtaSchema>;

export const LandingFooterSchema = z.object({
  copyright: z.string().trim().min(1),
  links: z.array(LandingNavLinkSchema).min(1),
  locales: z.array(
    z.object({
      code: LandingLocaleSchema,
      label: z.string().trim().min(1),
    }),
  ),
});

export type LandingFooter = z.infer<typeof LandingFooterSchema>;

export const LandingContentSchema = z.object({
  locale: LandingLocaleSchema,
  nav: LandingNavSchema,
  hero: LandingHeroSchema,
  statement: LandingStatementSchema,
  howItWorks: LandingHowItWorksSchema,
  highlights: z.array(LandingHighlightSlideSchema).length(3),
  useCases: LandingUseCasesSchema,
  journal: LandingJournalSchema,
  faq: LandingFaqSchema,
  finalCta: LandingFinalCtaSchema,
  footer: LandingFooterSchema,
});

export type LandingContent = z.infer<typeof LandingContentSchema>;
export type LandingContentInput = z.input<typeof LandingContentSchema>;

/**
 * Validates untrusted or seed landing content bundles at the boundary.
 */
export function parseLandingContent(raw: unknown): LandingContent {
  const result = LandingContentSchema.safeParse(raw);
  if (!result.success) {
    throw new Error(
      `Invalid landing content bundle: ${result.error.issues
        .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
        .join('; ')}`,
    );
  }
  return result.data;
}
