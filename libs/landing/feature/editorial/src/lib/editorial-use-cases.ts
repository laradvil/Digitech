import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LandingUseCaseItem } from '@lib/landing-domain';

@Component({
  selector: 'pos-editorial-use-cases',
  imports: [RouterLink],
  template: `
    @let isId = locale() === 'id';
    <section
      class="mx-auto max-w-[1240px] px-6 pt-36 pb-24 md:px-12 md:pt-44 md:pb-36"
    >
      <p
        class="type-landing-ui text-landing-friends mb-5 tracking-[0.18em] uppercase"
      >
        {{ isId ? 'Kemungkinan' : 'Possibilities' }}
      </p>
      <h1 class="type-landing-headline max-w-[16ch] text-white">
        {{
          isId
            ? 'Apa yang bisa dijalankan dengan Posisu?'
            : 'What can you run with Posisu?'
        }}
      </h1>
      <p class="type-landing-p mt-6 max-w-[58ch] text-white/65">
        {{
          isId
            ? 'Jelajahi alur kerja untuk kasir, banyak toko, pelaporan, dan akses tim.'
            : 'Explore workflows for checkout counters, multiple stores, reporting, and team access.'
        }}
      </p>
      <div class="mt-14 grid gap-4 md:grid-cols-2 md:gap-6">
        @for (item of items(); track item.slug) {
          <a
            [routerLink]="'/use-cases/' + item.slug"
            class="scroll-mt-32 rounded-[28px] border border-white/10 bg-white/[0.035] p-7 transition-colors hover:bg-white/[0.07] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white md:p-9"
          >
            <p
              class="type-landing-ui mb-5 font-mono"
              [style.color]="item.accentHex"
            >
              0{{ $index + 1 }}
            </p>
            <h2 class="type-landing-h2 text-white">{{ item.title }}</h2>
            <p class="type-landing-p mt-4 text-white/65">
              {{ item.description }}
            </p>
          </a>
        }
      </div>
    </section>
  `,
})
export class EditorialUseCases {
  readonly locale = input.required<'id' | 'en'>();
  readonly items = input.required<LandingUseCaseItem[]>();
}
