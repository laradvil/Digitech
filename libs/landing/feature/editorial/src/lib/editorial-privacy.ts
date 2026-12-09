import { Component, input } from '@angular/core';
import { LandingLocale } from '@lib/landing-domain';

@Component({
  selector: 'pos-editorial-privacy',
  imports: [],
  template: `
    @let isId = locale() === 'id';
    <article
      class="mx-auto max-w-[900px] px-6 pt-36 pb-24 md:px-12 md:pt-44 md:pb-36"
    >
      <p
        class="type-landing-ui text-landing-friends mb-5 tracking-[0.18em] uppercase"
      >
        {{ isId ? 'Privasi' : 'Privacy' }}
      </p>
      <h1 class="type-landing-headline text-white">
        {{
          isId
            ? 'Privasi dan batas workspace'
            : 'Privacy and workspace boundaries'
        }}
      </h1>
      <p class="type-landing-p mt-6 max-w-[65ch] text-white/70">
        {{
          isId
            ? 'Informasi ini menjelaskan pemrosesan pada konsol demo Posisu yang tersedia saat ini. Ini bukan kebijakan untuk layanan produksi atau penyedia hosted.'
            : 'This page describes data handling in the current Posisu console demo. It is not a policy for a production service or hosted provider.'
        }}
      </p>
      <div class="mt-12 space-y-10">
        @for (section of items(); track section.heading) {
          <section>
            <h2 class="type-landing-h2 text-white">{{ section.heading }}</h2>
            <p class="type-landing-p mt-3 max-w-[68ch] text-white/65">
              {{ section.body }}
            </p>
          </section>
        }
      </div>
    </article>
  `,
})
export class EditorialPrivacy {
  readonly locale = input.required<LandingLocale>();
  readonly items = input.required<
    readonly {
      readonly heading: string;
      readonly body: string;
    }[]
  >();
}
