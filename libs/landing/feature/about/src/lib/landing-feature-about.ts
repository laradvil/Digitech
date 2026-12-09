import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LandingContentStore } from '@lib/landing-domain';

const dataTranslation = {
  id: [
    {
      number: '01',
      title: 'Alur kerja yang jelas',
      description:
        'Pesanan, status, dan total dirangkum supaya staf dapat memahami pekerjaan berikutnya dengan cepat.',
    },
    {
      number: '02',
      title: 'Batas toko yang tegas',
      description:
        'Workspace menjaga katalog, pesanan, laporan, dan penetapan akses tetap berada pada lingkup toko yang dipilih.',
    },
    {
      number: '03',
      title: 'Antarmuka yang menyesuaikan',
      description:
        'Bahasa, mata uang, tema, dan kepadatan dapat disesuaikan untuk kebutuhan orang dan perangkat.',
    },
  ],
  en: [
    {
      number: '01',
      title: 'Clear daily workflows',
      description:
        'Orders, status, and totals stay together so staff can quickly understand what needs attention next.',
    },
    {
      number: '02',
      title: 'Clear store boundaries',
      description:
        'Workspaces keep catalogs, orders, reports, and access assignments within the selected store.',
    },
    {
      number: '03',
      title: 'An adaptable interface',
      description:
        'Language, currency, theme, and density can fit the needs of different people and devices.',
    },
  ],
};

@Component({
  selector: 'pos-landing-feature-about',
  imports: [RouterLink],
  template: `
    <article
      class="mx-auto max-w-[1240px] px-6 pt-36 pb-24 md:px-12 md:pt-44 md:pb-36"
    >
      <header class="max-w-[920px]">
        <p
          class="type-landing-ui text-landing-friends mb-5 inline-flex rounded-full border border-white/15 bg-white/5 px-4 py-2"
        >
          {{ store.locale() === 'id' ? 'TENTANG POSISU' : 'ABOUT POSISU' }}
        </p>
        <h1 class="type-landing-headline text-balance text-white">
          {{ store.hero().taglineLead }} {{ store.hero().taglineTail }}
        </h1>
        <p class="type-landing-p mt-6 max-w-[62ch] text-white/70">
          {{ store.hero().subtitle }}
        </p>
      </header>
      <section
        class="mt-16 grid gap-10 border-y border-white/10 py-10 md:mt-24 md:grid-cols-[0.8fr_1.2fr] md:gap-16 md:py-14"
      >
        <div>
          <p
            class="type-landing-ui text-landing-solo tracking-[0.18em] uppercase"
          >
            {{ store.locale() === 'id' ? 'TUJUAN' : 'THE INTENT' }}
          </p>
          <h2 class="type-landing-h2 mt-5 max-w-[15ch] text-white">
            {{
              store.locale() === 'id'
                ? 'Lebih sedikit gesekan di setiap giliran kerja.'
                : 'Less friction through every shift.'
            }}
          </h2>
        </div>
        <p class="type-landing-p max-w-[62ch] self-end text-white/65">
          {{
            store.locale() === 'id'
              ? 'Posisu adalah konsol titik penjualan dan operasional ritel yang dirancang untuk membuat pekerjaan harian lebih mudah dibaca. Pengelolaan pesanan, katalog, akses tim, dan laporan berada dalam satu alur yang konsisten.'
              : 'Posisu is a point-of-sale and retail operations console designed to make daily work easier to read. Orders, catalogs, team access, and reports share a consistent set of workflows.'
          }}
        </p>
      </section>
      <section class="mt-14 md:mt-20">
        <h2 class="type-landing-h2 text-white">
          {{
            store.locale() === 'id'
              ? 'Dibangun untuk operasional nyata'
              : 'Built around real operations'
          }}
        </h2>
        <div class="mt-7 grid gap-4 md:grid-cols-3 md:gap-6">
          @for (principle of principles(); track principle.number) {
            <article
              class="rounded-[24px] border border-white/10 bg-white/[0.035] p-7 md:p-8"
            >
              <p class="type-landing-ui text-landing-solo font-mono">
                {{ principle.number }}
              </p>
              <h3 class="type-landing-h3 mt-7 text-white">
                {{ principle.title }}
              </h3>
              <p class="type-landing-p mt-4 text-white/65">
                {{ principle.description }}
              </p>
            </article>
          }
        </div>
      </section>
      <section
        class="mt-14 flex flex-col items-start justify-between gap-7 rounded-[28px] border border-white/10 bg-white/[0.035] p-7 md:mt-20 md:flex-row md:items-center md:p-10"
      >
        <div>
          <p
            class="type-landing-ui text-landing-friends tracking-[0.18em] uppercase"
          >
            {{
              store.locale() === 'id'
                ? 'LANJUTKAN MENJELAJAH'
                : 'KEEP EXPLORING'
            }}
          </p>
          <h2 class="type-landing-h2 mt-4 text-white">
            {{
              store.locale() === 'id'
                ? 'Lihat bagaimana alur ini bertemu.'
                : 'See how the workflows connect.'
            }}
          </h2>
        </div>
        <div class="flex flex-wrap gap-3">
          <a
            routerLink="/use-cases"
            class="type-landing-ui bg-landing-cta hover:bg-landing-cta/90 rounded-full px-6 py-3.5 text-black transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
            >{{
              store.locale() === 'id'
                ? 'Jelajahi kemungkinan'
                : 'Explore use cases'
            }}
            <span aria-hidden="true" class="ml-1">→</span></a
          >
          <a
            routerLink="/support"
            class="type-landing-ui rounded-full border border-white/20 px-6 py-3.5 text-white/75 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
            >{{ store.locale() === 'id' ? 'Buka bantuan' : 'Get support' }}</a
          >
        </div>
      </section>
    </article>
  `,
})
export class LandingFeatureAbout {
  readonly store = inject(LandingContentStore);
  readonly principles = computed(() => dataTranslation[this.store.locale()]);
}
