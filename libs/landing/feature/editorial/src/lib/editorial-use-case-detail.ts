import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  LandingLocale,
  LandingUseCaseItem,
  LandingUseCaseSlugSchema,
  LandingUseCaseStorySchema,
  USE_CASE_DETAILS,
} from '@lib/landing-domain';
import { LandingUseCaseVisualStage } from '@lib/landing-ui';
import { ObjectUtil } from '@lib/shared-utils';

@Component({
  selector: 'pos-editorial-use-case-detail',
  imports: [RouterLink, LandingUseCaseVisualStage],
  template: `
    @let story = useCase();
    @let isId = locale() === 'id';
    @if (!story) {
      <section class="mx-auto max-w-3xl px-6 pt-40 pb-32">
        <h1 class="type-landing-headline text-white">
          {{ isId ? 'Alur kerja tidak ditemukan' : 'Use case not found' }}
        </h1>
        <a
          routerLink="/use-cases"
          class="mt-8 inline-block text-white underline"
        >
          {{ isId ? 'Jelajahi semua kemungkinan' : 'Browse all use cases' }}
        </a>
      </section>
    } @else {
      <article
        class="mx-auto max-w-[1240px] px-6 pt-32 pb-24 md:px-12 md:pt-40 md:pb-36"
      >
        <a
          routerLink="/use-cases"
          class="type-landing-ui inline-flex rounded-full border border-white/20 px-4 py-2 text-white/75 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
        >
          ← {{ isId ? 'Semua kemungkinan' : 'All use cases' }}
        </a>
        <header
          class="mt-8 rounded-[32px] border border-white/10 p-8 md:p-14"
          [style.background]="
            'linear-gradient(130deg, ' +
            story.accentHex +
            '22, rgba(255,255,255,0.035) 60%)'
          "
        >
          <p
            class="type-landing-ui mb-5 font-mono"
            [style.color]="story.accentHex"
          >
            {{ isId ? 'ALUR KERJA' : 'WORKFLOW' }}
          </p>
          <h1 class="type-landing-headline max-w-[16ch] text-white">
            {{ story.title }}
          </h1>
          <p class="type-landing-p mt-6 max-w-[62ch] text-white/70">
            {{ story.summary }}
          </p>
        </header>
        @if (item(); as visualItem) {
          <div class="mt-8 md:mt-10">
            <pos-landing-use-case-visual-stage [item]="visualItem" />
          </div>
        }
        <section class="mt-16 md:mt-20">
          <h2 class="type-landing-h2 text-white">
            {{ isId ? 'Cara kerjanya' : 'How it works' }}
          </h2>
          <div class="mt-7 grid gap-4 md:grid-cols-3">
            @for (step of story.steps; track step.title; let index = $index) {
              <article
                class="rounded-[24px] border border-white/10 bg-white/[0.035] p-7 md:p-8"
              >
                <p
                  class="type-landing-ui font-mono"
                  [style.color]="story.accentHex"
                >
                  0{{ index + 1 }}
                </p>
                <h3 class="type-landing-h3 mt-7 text-white">
                  {{ step.title }}
                </h3>
                <p class="type-landing-p mt-4 text-white/65">
                  {{ step.description }}
                </p>
              </article>
            }
          </div>
        </section>
        <section class="mt-16 max-w-[820px] md:mt-20">
          <h2 class="type-landing-h2 text-white">
            {{ isId ? 'Pertanyaan umum' : 'Common questions' }}
          </h2>
          <div class="mt-6 divide-y divide-white/10 border-y border-white/10">
            @for (item of story.questions; track item.question) {
              <details class="py-5">
                <summary
                  class="cursor-pointer font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                >
                  {{ item.question }}
                </summary>
                <p class="type-landing-p mt-3 max-w-[68ch] text-white/65">
                  {{ item.answer }}
                </p>
              </details>
            }
          </div>
        </section>
        <section class="mt-16 md:mt-20">
          <h2 class="type-landing-h2 text-white">
            {{ isId ? 'Jelajahi alur lainnya' : 'Explore related workflows' }}
          </h2>
          <div class="mt-7 grid gap-4 md:grid-cols-2">
            @for (item of relatedUseCases(); track item.slug) {
              <a
                [routerLink]="'/use-cases/' + item.slug"
                class="rounded-[24px] border border-white/10 bg-white/[0.035] p-7 transition-colors hover:bg-white/[0.07] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
              >
                <p
                  class="type-landing-ui mb-4 font-mono"
                  [style.color]="item.accentHex"
                >
                  {{ isId ? 'ALUR TERKAIT' : 'RELATED WORKFLOW' }}
                </p>
                <h3 class="type-landing-h3 text-white">
                  {{ item.title }} <span aria-hidden="true">→</span>
                </h3>
                <p class="type-landing-p mt-3 text-white/65">
                  {{ item.description }}
                </p>
              </a>
            }
          </div>
        </section>
      </article>
    }
  `,
})
export class EditorialUseCaseDetail {
  readonly locale = input.required<LandingLocale>();
  readonly slug = input.required<string>();
  readonly items = input.required<LandingUseCaseItem[]>();
  readonly itemsMap = computed(() => {
    const list = this.items();
    return ObjectUtil.arrayToEntityMap(list, (x) => x.slug);
  });

  readonly item = computed(() => {
    const slug = LandingUseCaseSlugSchema.safeParse(this.slug());
    if (!slug.success) return undefined;
    return this.itemsMap()[slug.data];
  });

  readonly useCase = computed(() => {
    const item = this.item();
    if (!item) return undefined;
    const parsed = LandingUseCaseStorySchema.safeParse({
      slug: item.slug,
      title: item.title,
      summary: item.description,
      accentHex: item.accentHex,
      ...USE_CASE_DETAILS[this.locale()][item.slug],
    });
    if (!parsed.success) return undefined;
    return parsed.data;
  });

  readonly relatedUseCases = computed(() => {
    const relatedSlugs = this.useCase()?.relatedSlugs ?? [];
    return this.items().filter((x) => relatedSlugs.includes(x.slug));
  });
}
