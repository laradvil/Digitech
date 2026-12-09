import { Component, input } from '@angular/core';
import { ArticleCopy, LandingLocale } from '@lib/landing-domain';

@Component({
  selector: 'pos-editorial-journal-article',
  imports: [],
  template: `
    @let isId = locale() === 'id';
    @if (article(); as post) {
      <article
        class="mx-auto max-w-[900px] px-6 pt-32 pb-24 md:px-12 md:pt-40 md:pb-36"
      >
        <a
          routerLink="/journal"
          class="type-landing-ui inline-flex rounded-full border border-white/20 px-4 py-2 text-white/75 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
          >← {{ isId ? 'Kembali ke jurnal' : 'Back to journal' }}</a
        >
        <header
          class="mt-8 overflow-hidden rounded-[28px] text-black"
          [style.backgroundColor]="post.color"
        >
          <div
            class="relative flex aspect-2/1 items-center justify-center overflow-hidden border-b border-black/10 p-6 md:p-12"
            aria-hidden="true"
          >
            <div
              class="absolute -top-20 -right-12 size-64 rounded-full border border-black/15 md:size-96"
            ></div>
            <div
              class="absolute -bottom-24 -left-16 size-64 rounded-full border border-black/15 md:size-96"
            ></div>
            <div
              class="relative grid w-full max-w-[760px] grid-cols-[1.2fr_0.8fr] gap-3 rounded-[20px] border-2 border-black/80 bg-white/40 p-3 shadow-[12px_14px_0_rgba(0,0,0,0.16)] md:gap-5 md:rounded-[28px] md:p-6"
            >
              <div
                class="flex min-h-32 flex-col justify-between rounded-[14px] bg-black p-4 text-white md:min-h-56 md:rounded-[20px] md:p-7"
              >
                <span class="type-landing-ui text-white/60"
                  >POSISU / {{ post.category }}</span
                >
                <span class="type-landing-h2 text-white">{{
                  post.slug === 'big-picture-checkout-ergonomics'
                    ? isId
                      ? 'PESANAN'
                      : 'ORDERS'
                    : post.slug === 'workspace-isolation-without-friction'
                      ? 'WORKSPACES'
                      : 'TOKENS'
                }}</span>
                <div class="h-2 w-3/4 rounded-full bg-white/25">
                  <div class="h-full w-2/3 rounded-full bg-white"></div>
                </div>
              </div>
              <div class="flex flex-col gap-2 md:gap-4">
                <div
                  class="flex flex-1 items-center justify-center rounded-[14px] border-2 border-black/70 bg-white/40 md:rounded-[20px]"
                >
                  <span
                    class="size-10 rounded-full border-[6px] border-black md:size-20 md:border-10"
                    [style.borderTopColor]="post.color"
                  ></span>
                </div>
                <div
                  class="space-y-2 rounded-[14px] bg-black/10 p-3 md:space-y-3 md:rounded-[20px] md:p-5"
                >
                  <div class="h-2 rounded-full bg-black/60"></div>
                  <div class="h-2 w-2/3 rounded-full bg-black/25"></div>
                  <div class="h-2 w-4/5 rounded-full bg-black/25"></div>
                </div>
              </div>
            </div>
          </div>
          <div class="p-8 md:p-12">
            <p class="type-landing-ui font-semibold">
              {{ post.category }} · {{ post.readTime }}
            </p>
            <h1 class="type-landing-headline mt-5 text-balance">
              {{ post.title }}
            </h1>
            <p class="type-landing-p mt-5 max-w-[58ch]">{{ post.intro }}</p>
            <div
              class="mt-7 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-black/15 pt-5 text-sm font-medium"
            >
              <span>{{ post.author }}</span><span aria-hidden="true">·</span
              ><time datetime="2026-11-26">{{ post.date }}</time
              ><span aria-hidden="true">·</span><span>{{ post.readTime }}</span>
            </div>
          </div>
        </header>
        <div class="mx-auto mt-12 max-w-[68ch] space-y-10">
          @for (section of post.sections; track section.heading) {
            <section>
              <h2 class="type-landing-h2 text-white">{{ section.heading }}</h2>
              <p class="type-landing-p mt-3 text-white/70">
                {{ section.body }}
              </p>
            </section>
          }
        </div>
      </article>
    } @else {
      <section class="mx-auto max-w-3xl px-6 pt-40 pb-32">
        <h1 class="type-landing-headline">
          {{ isId ? 'Artikel tidak ditemukan' : 'Article not found' }}
        </h1>
        <a routerLink="/journal" class="mt-8 inline-block underline">{{
          isId ? 'Jelajahi jurnal' : 'Browse the journal'
        }}</a>
      </section>
    }
  `,
})
export class EditorialJournalArticle {
  readonly article = input<ArticleCopy | undefined>();
  readonly locale = input.required<LandingLocale>();
}
