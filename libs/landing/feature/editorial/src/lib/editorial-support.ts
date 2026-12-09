import { Component, input } from '@angular/core';
import { LandingLocale } from '@lib/landing-domain';

@Component({
  selector: 'pos-editorial-support',
  imports: [],
  template: `
    @let isId = locale() === 'id';
    <section
      class="mx-auto max-w-[1100px] px-6 pt-36 pb-24 md:px-12 md:pt-44 md:pb-36"
    >
      <p
        class="type-landing-ui text-landing-friends mb-5 tracking-[0.18em] uppercase"
      >
        {{ isId ? 'Bantuan' : 'Support' }}
      </p>
      <h1 class="type-landing-headline max-w-[16ch] text-white">
        {{ isId ? 'Mulai gunakan Posisu' : 'Get started with Posisu' }}
      </h1>
      <p class="type-landing-p mt-6 max-w-[62ch] text-white/65">
        {{
          isId
            ? 'Panduan ini menjelaskan alur konsol Posisu yang tersedia saat ini, termasuk akun dan data demo mode mock.'
            : 'This guide covers the Posisu console flows currently available, including accounts and demo data in mock mode.'
        }}
      </p>
      <div class="mt-12 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        @for (step of supportSteps(); track step.title; let index = $index) {
          <article
            class="rounded-[24px] border border-white/10 bg-white/[0.035] p-7 md:p-8"
          >
            <p class="type-landing-ui text-landing-solo font-mono">
              0{{ index + 1 }}
            </p>
            <h2 class="type-landing-h3 mt-6 text-white">{{ step.title }}</h2>
            <p class="type-landing-p mt-4 text-white/70">
              {{ step.description }}
            </p>
          </article>
        }
      </div>
      <h2 class="type-landing-h2 mt-20 text-white">
        {{ isId ? 'Pemecahan masalah' : 'Troubleshooting' }}
      </h2>
      <div class="mt-6 divide-y divide-white/10 border-y border-white/10">
        @for (issue of issues(); track issue.question) {
          <details class="py-5">
            <summary
              class="cursor-pointer font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
            >
              {{ issue.question }}
            </summary>
            <p class="type-landing-p mt-3 max-w-[68ch] text-white/65">
              {{ issue.answer }}
            </p>
          </details>
        }
      </div>
      <p class="type-landing-p mt-10 max-w-[65ch] text-white/60">
        {{
          isId
            ? 'Untuk pengaturan akun dan izin, hubungi ADMIN atau OWNER workspace Anda.'
            : 'For account and access changes, contact an ADMIN or OWNER in your workspace.'
        }}
      </p>
      <a
        routerLink="/privacy"
        class="type-landing-ui mt-5 inline-flex rounded-full border border-white/20 px-5 py-3 text-white/75 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
      >
        {{ isId ? 'Baca informasi privasi' : 'Read privacy information' }}
        <span aria-hidden="true" class="ml-2">→</span>
      </a>
    </section>
  `,
})
export class EditorialSupport {
  readonly locale = input.required<LandingLocale>();
  readonly supportSteps = input.required<
    readonly {
      readonly title: string;
      readonly description: string;
    }[]
  >();
  readonly issues = input.required<
    readonly {
      readonly question: string;
      readonly answer: string;
    }[]
  >();
}
