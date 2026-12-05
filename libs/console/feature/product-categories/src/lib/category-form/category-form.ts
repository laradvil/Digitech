import {
  Component,
  computed,
  effect,
  inject,
  model,
  signal,
} from '@angular/core';
import { form, FormField } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTooltipModule } from '@angular/material/tooltip';
import { NotificationService } from '@lib/console-core';
import {
  ImagePresetsStore,
  ImageStorageRepo,
  ProductCategoriesStore,
} from '@lib/console-data-access';
import { ColorInput } from '@lib/console-ui-color-input';
import {
  ConfirmationDialog,
  ConfirmDialogData,
} from '@lib/console-ui-confirmation-dialog';
import { IconSelectInput } from '@lib/console-ui-icon-select-input';
import { ImageSelectInput } from '@lib/console-ui-image-select-input';
import {
  SimpleItemCard,
  SimpleItemCardConfig,
} from '@lib/console-ui-simple-item-card';
import {
  type AddProductCategory,
  type ColorPreset,
  type ProductCategory,
  PosIcon,
  PRODUCT_CATEGORY_COLOR_PRESETS,
  ImageUploadInput,
  ImageUploadOptions,
} from '@lib/shared-domain';
import { PosToneDirective } from '@lib/shared-ui';
import { ObjectUtil } from '@lib/shared-utils';

type FormValue = AddProductCategory;

@Component({
  selector: 'pos-console-feature-product-category-form',
  styleUrl: 'category-form.css',
  templateUrl: 'category-form.html',
  imports: [
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatTooltipModule,
    MatSlideToggleModule,
    MatProgressSpinner,
    MatIcon,
    FormField,
    PosToneDirective,
    SimpleItemCard,
    ImageSelectInput,
    ColorInput,
    IconSelectInput,
  ],
})
export class CategoryForm {
  readonly store = inject(ProductCategoriesStore);
  readonly imageStore = inject(ImagePresetsStore);
  readonly imageStorage = inject(ImageStorageRepo);
  private readonly notify = inject(NotificationService);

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
      imageUrl: item.imageUrl || item.imagePath,
    };
  });

  async addColor(input: ColorPreset) {
    await this.store.addColor(input);
    this.form.color().value.set(input.hex);
    this.notify.success('Color added.');
  }

  async removeIcon(input: string) {
    await this.store.removeIcon(input);
    const newSelected = this.store.icons()[0];
    this.form.icon().value.set(newSelected);
    this.notify.info('Icon removed.');
  }

  async addIcon(input: PosIcon) {
    await this.store.addIcon(input);
    this.form.icon().value.set(input);
    this.notify.success('Icon added.');
  }

  async removeColor(hex: string) {
    await this.store.removeColor(hex);
    const newSelected = this.store.colors()[0].hex;
    this.form.color().value.set(newSelected);
    this.notify.info('Color removed.');
  }

  async onAddImage(url: string) {
    try {
      const label = `${this.category()?.name ?? 'category'}-${crypto.randomUUID()}`;
      await this.imageStore.addItem({ url, label });
      this.form.imagePath().value.set(url);
      this.form.imageUrl().value.set(url);
      this.form.imagePath().markAsDirty();
      this.form.imageUrl().markAsDirty();
      this.notify.success('Image added!');
    } catch (e) {
      this.notify.error(e);
    }
  }

  async onRemoveImage(url: string) {
    try {
      await this.imageStore.removeByUrl(url);
      this.form.imagePath().value.set('');
      this.form.imageUrl().value.set('');
      this.form.imagePath().markAsDirty();
      this.form.imageUrl().markAsDirty();
      this.notify.info('Image removed!');
    } catch (e) {
      this.notify.error(e);
    }
  }

  readonly onUploadImage = async (
    input: ImageUploadInput,
    options?: ImageUploadOptions,
  ): Promise<void> => {
    try {
      const asset = await this.imageStorage.upload(input, options);
      const label = `${this.category()?.name ?? 'category'}-${crypto.randomUUID()}`;
      await this.imageStore.addItem({
        label,
        imagePath: asset.imagePath,
        url: asset.previewUrl,
      });
      this.form.imagePath().value.set(asset.imagePath);
      this.form.imagePath().markAsDirty();
      this.form.imageUrl().value.set(asset.previewUrl);
      this.form.imageUrl().markAsDirty();
      this.notify.success('Image uploaded!');
    } catch (e) {
      this.notify.error(e);
      throw e;
    }
  };

  async submit(e: Event) {
    e.preventDefault();
    const id = this.category()?.id;
    this.isSubmitting.set(true);
    const formValue = this.form().value();
    try {
      if (this.editMode() && id) {
        await this.store.patchItem(id, formValue);
        this.notify.success('Item updated successfully!');
      } else {
        const resp = await this.store.addItem(formValue);
        this.category.set(resp);
        this.notify.success('Item added successfully!');
      }
    } catch (err) {
      this.notify.error(err);
    } finally {
      this.isSubmitting.set(false);
    }
  }

  protected readonly dialog = inject(MatDialog);

  async removeCategory(categoryId?: string) {
    if (!categoryId) return;
    const data: ConfirmDialogData = {
      title: 'Confirm Removal',
      subtitle: 'Remove product category',
      message:
        "Are you sure to remove this product category? This action can't be undone, proceed with caution.",
      confirmText: 'Yes, confirm',
      cancelText: 'Cancel',
      tone: 'danger',
    };
    const ref = this.dialog.open<
      ConfirmationDialog,
      ConfirmDialogData,
      boolean
    >(ConfirmationDialog, {
      width: '480px',
      maxWidth: '96vw',
      panelClass: 'pos-cyber-dialog',
      backdropClass: 'pos-dialog-backdrop-blur',
      data,
    });
    ref.afterClosed().subscribe(async (confirmed) => {
      if (confirmed) {
        await this.proceedRemoval(categoryId);
      }
    });
  }

  private async proceedRemoval(id: string) {
    this.isSubmitting.set(true);
    try {
      await this.store.removeItem(id);
      const list = this.store.items();
      if (list.length) this.category.set(list[0]);
      this.isSubmitting.set(false);
      this.notify.success('Item removed successfully!');
    } catch (error) {
      this.isSubmitting.set(false);
      this.notify.error(error);
    }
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
      imagePath: '',
      imageUrl: '',
      active: true,
    };
  }

  constructor() {
    effect(() => {
      if (this.editMode() && this.store.resource.hasValue()) {
        const category = this.category();
        if (category) this.form().value.set(category);
      } else {
        this.#setDefaultValue();
      }
    });
  }
}
