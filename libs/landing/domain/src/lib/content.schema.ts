import { LocaleSchema } from '@shared/domain';
import { z } from 'zod';

export const CursorConfigSchema = z.object({
  variant: z.enum(['emoji', 'chat', 'name']),
  label: z.string().trim().min(1),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  textColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
});

export type CursorConfig = z.infer<typeof CursorConfigSchema>;

export const BuddyPersonaSchema = z.object({
  name: z.string().trim().min(1),
  emoji: z.string().trim().min(1),
  message: z.string().trim().min(1),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
});

export type BuddyPersona = z.infer<typeof BuddyPersonaSchema>;

export const LinkTargetSchema = z.enum(['anchor', 'route', 'external']);

export type LinkTarget = z.infer<typeof LinkTargetSchema>;

export const NavLinkSchema = z.object({
  id: z.string().trim().min(1),
  label: z.string().trim().min(1),
  href: z.string().trim().min(1),
  target: LinkTargetSchema,
});

export type NavLink = z.infer<typeof NavLinkSchema>;

export const CtaActionSchema = z.object({
  label: z.string().trim().min(1),
  sublabel: z.string().trim().min(1).optional(),
  href: z.string().trim().min(1),
  target: LinkTargetSchema,
});

export type CtaAction = z.infer<typeof CtaActionSchema>;

export const NavContentSchema = z.object({
  brandLabel: z.string().trim().min(1),
  links: z.array(NavLinkSchema).min(1),
  cta: CtaActionSchema,
});

export type NavContent = z.infer<typeof NavContentSchema>;

export const HeroPersonaSchema = z.object({
  initial: z.string().trim().min(1).max(2),
  name: z.string().trim().min(1),
  contextLabel: z.string().trim().min(1),
  accentHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  statusNote: z.string().trim().min(1),
});

export type HeroPersona = z.infer<typeof HeroPersonaSchema>;

export const HeroSchema = z.object({
  wordmarkPrefix: z.string().trim().min(1),
  wordmarkSuffix: z.string().trim().min(1),
  accessibleTitle: z.string().trim().min(1),
  taglineLead: z.string().trim().min(1),
  taglineTail: z.string().trim().min(1),
  subtitle: z.string().trim().min(1),
  cta: CtaActionSchema,
  platformNote: z.string().trim().min(1),
  stageAriaLabel: z.string().trim().min(1),
  personas: z.tuple([HeroPersonaSchema, HeroPersonaSchema]),
  caption: z.string().trim().min(1),
});

export type Hero = z.infer<typeof HeroSchema>;

export const StatementSchema = z.object({
  lead: z.string().trim().min(1),
  highlightPhrase: z.string().trim().min(1),
  tail: z.string().trim().min(1),
  secondaryLine: z.string().trim().min(1),
});

export type Statement = z.infer<typeof StatementSchema>;

export const HowItWorksStepSchema = z.object({
  stepNumber: z.number().int().positive(),
  title: z.string().trim().min(1),
  description: z.string().trim().min(1),
  sceneKey: z.enum(['install', 'orders', 'reports']),
  buddyChat: z.string().trim().min(1),
  buddyEmoji: z.string().trim().min(1),
});

export type HowItWorksStep = z.infer<typeof HowItWorksStepSchema>;

export const HowItWorksSchema = z.object({
  title: z.string().trim().min(1),
  steps: z.array(HowItWorksStepSchema).length(3),
});

export type HowItWorks = z.infer<typeof HowItWorksSchema>;

export const HighlightSlideKeySchema = z.enum(['solo', 'friends', 'everyone']);

export type HighlightSlideKey = z.infer<typeof HighlightSlideKeySchema>;

export const HighlightPillSchema = z.object({
  id: z.string().trim().min(1),
  label: z.string().trim().min(1),
  previewTitle: z.string().trim().min(1),
  previewCaption: z.string().trim().min(1),
});

export type HighlightPill = z.infer<typeof HighlightPillSchema>;

export const HighlightSlideSchema = z.object({
  key: HighlightSlideKeySchema,
  eyebrow: z.string().trim().min(1),
  accentHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  headline: z.string().trim().min(1),
  description: z.string().trim().min(1),
  pills: z.array(HighlightPillSchema).min(3),
});

export type HighlightSlide = z.infer<typeof HighlightSlideSchema>;

export const UseCaseSlugSchema = z.enum([
  'fast-counter',
  'multi-store',
  'shift-reports',
  'custom-access',
  'visual-catalogs',
  'bilingual-ops',
  'cyber-ergonomics',
]);

export type UseCaseSlug = z.infer<typeof UseCaseSlugSchema>;

export const UseCaseItemSchema = z.object({
  slug: UseCaseSlugSchema,
  title: z.string().trim().min(1),
  description: z.string().trim().min(1),
  readMoreLabel: z.string().trim().min(1),
  href: z.string().trim().min(1),
  accentHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
});

export type UseCaseItem = z.infer<typeof UseCaseItemSchema>;

export const UseCasesSchema = z.object({
  eyebrow: z.string().trim().min(1),
  title: z.string().trim().min(1),
  items: z.array(UseCaseItemSchema).min(1),
});

export type UseCases = z.infer<typeof UseCasesSchema>;

export const JournalPostSchema = z.object({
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

export type JournalPost = z.infer<typeof JournalPostSchema>;

export const JournalSchema = z.object({
  eyebrow: z.string().trim().min(1),
  title: z.string().trim().min(1),
  readAllLabel: z.string().trim().min(1),
  readAllHref: z.string().trim().min(1),
  posts: z.array(JournalPostSchema).length(3),
});

export type Journal = z.infer<typeof JournalSchema>;

export const FaqItemSchema = z.object({
  id: z.string().trim().min(1),
  question: z.string().trim().min(1),
  answer: z.string().trim().min(1),
  linkLabel: z.string().trim().min(1).optional(),
  linkHref: z.string().trim().min(1).optional(),
  defaultOpen: z.boolean().optional(),
});

export type FaqItem = z.infer<typeof FaqItemSchema>;

export const UseCaseStorySchema = z.object({
  slug: UseCaseSlugSchema,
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
  relatedSlugs: z.array(UseCaseSlugSchema).min(2).max(2),
});

export type UseCaseStory = z.infer<typeof UseCaseStorySchema>;

export const FaqSchema = z.object({
  title: z.string().trim().min(1),
  items: z.array(FaqItemSchema).min(1),
});

export type Faq = z.infer<typeof FaqSchema>;

export const FinalCtaSchema = z.object({
  title: z.string().trim().min(1),
  subtitle: z.string().trim().min(1),
  primaryCta: CtaActionSchema,
  secondaryCta: CtaActionSchema,
});

export type FinalCta = z.infer<typeof FinalCtaSchema>;

export const FooterContentSchema = z.object({
  copyright: z.string().trim().min(1),
  links: z.array(NavLinkSchema).min(1),
  locales: z.array(
    z.object({
      code: LocaleSchema,
      label: z.string().trim().min(1),
    }),
  ),
});

export type FooterContent = z.infer<typeof FooterContentSchema>;

export const ContentSchema = z.object({
  locale: LocaleSchema,
  nav: NavContentSchema,
  hero: HeroSchema,
  statement: StatementSchema,
  howItWorks: HowItWorksSchema,
  highlights: z.array(HighlightSlideSchema).length(3),
  useCases: UseCasesSchema,
  journal: JournalSchema,
  faq: FaqSchema,
  finalCta: FinalCtaSchema,
  footer: FooterContentSchema,
});

export type Content = z.infer<typeof ContentSchema>;
export type ContentInput = z.input<typeof ContentSchema>;
