import {
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  model,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { form, FormField } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import {
  ProductCategoriesStore,
  ProductCategoryRepo,
} from '@lib/console-data-access';
import { ImageSelectInput } from '@lib/console-ui-image-select-input';
import {
  SimpleItemCard,
  SimpleItemCardConfig,
} from '@lib/console-ui-simple-item-card';
import { ColorInput } from '@lib/console-ui-color-input';
import { IconSelectInput } from '@lib/console-ui-icon-select-input';
import {
  type AddProductCategory,
  type ColorPreset,
  type ProductCategory,
  PosIcon,
  PRODUCT_CATEGORY_COLOR_PRESETS,
} from '@lib/shared-domain';
import { ObjectUtil } from '@lib/shared-utils';
import { finalize } from 'rxjs';

type FormValue = AddProductCategory;

@Component({
  selector: 'pos-console-feature-product-category-form',
  styleUrl: 'category-form.css',
  templateUrl: 'category-form.html',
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
    ColorInput,
    IconSelectInput,
  ],
})
export class CategoryForm {
  #dref = inject(DestroyRef);
  readonly repo = inject(ProductCategoryRepo);
  readonly store = inject(ProductCategoriesStore);
  readonly snackBar = inject(MatSnackBar);

  readonly category = model.required<ProductCategory | null>();
  readonly editMode = computed(() => Boolean(this.category()?.id));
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
      status: item.active ? 'success' : 'mute',
      imageUrl: item.imageUrl,
    };
  });

  protected addColor(input: ColorPreset): void {
    this.repo
      .addColorPreset(input)
      .pipe(takeUntilDestroyed(this.#dref))
      .subscribe((resp) => {
        this.store.addColor(resp);
        this.form.color().value.set(resp.hex);
        this.notify('Color added.');
      });
  }

  protected removeIcon(input: string): void {
    this.repo
      .removeIconPreset(input)
      .pipe(takeUntilDestroyed(this.#dref))
      .subscribe(() => {
        this.store.removeIcon(input);
        const newSelected = this.store.icons()[0];
        this.form.icon().value.set(newSelected);
        this.notify('Icon removed.');
      });
  }

  protected addIcon(input: PosIcon): void {
    this.repo
      .addIconPreset(input)
      .pipe(takeUntilDestroyed(this.#dref))
      .subscribe((resp) => {
        this.store.addIcon(resp);
        this.form.color().value.set(resp);
        this.notify('Icon added.');
      });
  }

  protected removeColor(hex: string): void {
    this.repo
      .removeColorPreset(hex)
      .pipe(takeUntilDestroyed(this.#dref))
      .subscribe(() => {
        this.store.removeColor(hex);
        const newSelected = this.store.colors()[0].hex;
        this.form.color().value.set(newSelected);
        this.notify('Color removed.');
      });
  }

  protected onAddImage(url: string): void {
    this.repo
      .addImagePreset({ url, label: 'TBD' })
      .pipe(takeUntilDestroyed(this.#dref))
      .subscribe({
        next: (resp) => {
          this.store.addImage(resp);
          this.form.imageUrl().value.set(url);
          this.form.imageUrl().markAsDirty();
          this.notify('Image added!');
        },
      });
  }

  protected onRemoveImage(url: string): void {
    this.repo
      .removeImagePreset(url)
      .pipe(takeUntilDestroyed(this.#dref))
      .subscribe({
        next: () => {
          this.store.removeImage(url);
          this.form.imageUrl().value.set('');
          this.form.imageUrl().markAsDirty();
          this.notify('Image removed!');
        },
      });
  }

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
          this.notify('Item updated successfully!');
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
          this.category.set(resp);
          this.notify('Item added successfully!');
        });
    }
  }

  protected removeCategory(id?: string): void {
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
        const list = this.store.categories();
        if (list.length) {
          this.category.set(list[0]);
        }
        this.notify('Item removed successfully!');
      });
  }

  private notify(message: string): void {
    this.snackBar.open(message, 'OK', {
      duration: 2600,
      horizontalPosition: 'center',
      verticalPosition: 'bottom',
    });
  }

  #setDefaultValue(): void {
    this.form().value.set(this.#getDefaultValue());
  }

  #getDefaultValue(): FormValue {
    return <FormValue>{
      name: '',
      code: `CAT-${Math.floor(100 + Math.random() * 899)}`,
      icon: 'add_box',
      color: ObjectUtil.randomFrom(PRODUCT_CATEGORY_COLOR_PRESETS).hex,
      imageUrl: '',
      active: true,
    };
  }

  constructor() {
    effect(() => {
      if (this.editMode()) {
        const category = this.category();
        if (category) {
          this.form().value.set(category);
        }
      } else {
        this.#setDefaultValue();
      }
    });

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
