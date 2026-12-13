import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  UseCaseItem,
  UseCaseSlugSchema,
  UseCaseStorySchema,
  USE_CASE_DETAILS,
} from '@lp/domain';
import { UiUseCaseVisualStage } from '@lp/ui-visual-stage';
import { Locale } from '@shared/domain';
import { ObjectUtil } from '@shared/utils';

@Component({
  selector: 'lp-editorial-use-case-detail',
  templateUrl: './use-case-detail.html',
  imports: [RouterLink, UiUseCaseVisualStage],
})
export class LpEditorialUseCaseDetail {
  readonly locale = input.required<Locale>();
  readonly slug = input.required<string>();
  readonly items = input.required<UseCaseItem[]>();
  readonly itemsMap = computed(() => {
    const list = this.items();
    return ObjectUtil.arrayToEntityMap(list, (x) => x.slug);
  });

  readonly item = computed(() => {
    const slug = UseCaseSlugSchema.safeParse(this.slug());
    if (!slug.success) return undefined;
    return this.itemsMap()[slug.data];
  });

  readonly useCase = computed(() => {
    const item = this.item();
    if (!item) return undefined;
    const parsed = UseCaseStorySchema.safeParse({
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
