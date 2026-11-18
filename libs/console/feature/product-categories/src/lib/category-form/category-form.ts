import {
  booleanAttribute,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  signal,
  ViewEncapsulation,
} from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { form, FormField } from "@angular/forms/signals";
import { MatButtonModule } from "@angular/material/button";
import { MatFormFieldModule } from "@angular/material/form-field";
import { MatIcon } from "@angular/material/icon";
import { MatInputModule } from "@angular/material/input";
import { MatProgressSpinner } from "@angular/material/progress-spinner";
import { MatSlideToggleModule } from "@angular/material/slide-toggle";
import { MatTooltipModule } from "@angular/material/tooltip";
import { ProductCategoriesStore, ProductCategoryRepo } from "@lib/console-data-access";
import { ImageSelectInput } from "@lib/console-ui-image-select-input";
import { SimpleItemCard, SimpleItemCardConfig } from "@lib/console-ui-simple-item-card";
import {
  AddProductCategory,
  PRODUCT_CATEGORY_COLOR_PRESETS,
  ProductCategory,
} from "@lib/shared-domain";
import { ObjectUtil } from "@lib/shared-utils";
import { finalize } from "rxjs";

type FormValue = AddProductCategory;

@Component({
  selector: "pos-console-feature-product-category-form",
  styleUrl: "category-form.css",
  templateUrl: "category-form.html",
  encapsulation: ViewEncapsulation.None,
  imports: [
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatTooltipModule,
    MatSlideToggleModule,
    MatProgressSpinner,
    MatIcon,
    FormField,
    SimpleItemCard,
    ImageSelectInput,
  ],
})
export class CategoryForm {
  #dref = inject(DestroyRef);
  readonly repo = inject(ProductCategoryRepo);
  readonly store = inject(ProductCategoriesStore);

  readonly category = input.required<ProductCategory | null>();
  readonly editMode = input<boolean>(false, { transform: booleanAttribute });
  readonly formModel = signal<FormValue>(this.#getDefaultValue());
  readonly isSubmitting = signal(false);

  readonly form = form(this.formModel);

  readonly cardConfig = computed<SimpleItemCardConfig>(() => {
    const item = this.formModel();
    return {
      title: item.name,
      subtitle: item.code,
      iconName: item.icon,
      hexColor: item.color,
      badgeLabel: `${999} ITEMS`,
      status: item.active ? "success" : "mute",
      imageUrl: item.imageUrl,
    };
  });

  protected submit(e: Event): void {
    e.preventDefault();
    const id = this.category()?.id;
    this.isSubmitting.set(true);
    if (this.editMode() && id) {
      this.repo
        .updateProductCategory(id, this.form().value())
        .pipe(
          finalize(() => this.isSubmitting.set(false)),
          takeUntilDestroyed(this.#dref),
        )
        .subscribe((resp) => {
          this.store.updateCategory(id, resp);
        });
    } else {
      this.repo
        .addProductCategory(this.form().value())
        .pipe(
          finalize(() => this.isSubmitting.set(false)),
          takeUntilDestroyed(this.#dref),
        )
        .subscribe((resp) => {
          this.store.addCategory(resp);
          this.#setDefaultValue();
        });
    }
  }

  protected removeCategory(): void {
    const id = this.category()?.id;
    if (!id) return;
    this.isSubmitting.set(true);
    this.repo
      .removeProductCategory(id)
      .pipe(
        finalize(() => this.isSubmitting.set(false)),
        takeUntilDestroyed(this.#dref),
      )
      .subscribe(() => {
        this.store.removeCategory(id);
      });
  }

  protected addColor(hex: string): void {
    this.repo
      .addColorPreset({ name: "test", hex })
      .pipe(takeUntilDestroyed(this.#dref))
      .subscribe(() => {
        this.form.color().value.set(hex);
      });
  }

  #setDefaultValue(): void {
    this.formModel.set(this.#getDefaultValue());
  }

  #getDefaultValue(): FormValue {
    return <FormValue>{
      name: "",
      code: `CAT-${Math.floor(100 + Math.random() * 899)}`,
      icon: "add_box",
      color: ObjectUtil.randomFrom(PRODUCT_CATEGORY_COLOR_PRESETS).hex,
      imageUrl: "",
      active: true,
    };
  }

  protected readonly syncForm = effect(() => {
    const category = this.category();
    if (this.editMode() && category) {
      this.formModel.set(category);
    } else {
      this.#setDefaultValue();
    }
  });

  constructor() {
    this.#setDefaultValue();

    // TODO: do this in app init after logged in.
    this.repo
      .getColorPresets()
      .pipe(takeUntilDestroyed())
      .subscribe((resp) => {
        this.store.setColors(resp);
      });
    this.repo
      .getImagePresets()
      .pipe(takeUntilDestroyed())
      .subscribe((resp) => {
        this.store.setImages(resp);
      });
    this.repo
      .getIconPresets()
      .pipe(takeUntilDestroyed())
      .subscribe((resp) => {
        this.store.setIcons(resp);
      });
  }
}
