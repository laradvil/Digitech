import {
  Component,
  computed,
  effect,
  inject,
  model,
  output,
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
import { LocalizationService, NotificationService } from '@lib/console-core';
import {
  ImagePresetsStore,
  ProductCategoriesStore,
} from '@lib/console-data-access';
import {
  type AddProductCategory,
  type ColorPreset,
  type ProductCategory,
  PosIcon,
  PRODUCT_CATEGORY_COLOR_PRESETS,
} from '@lib/console-domain';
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
import { PosToneDirective } from '@lib/shared-ui-common';
import { ObjectUtil } from '@lib/shared-utils';

type FormValue = AddProductCategory;

@Component({
  selector: 'pos-console-feature-product-category-form',
  styleUrl: './category-form.css',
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
  private readonly notify = inject(NotificationService);
  readonly i18n = inject(LocalizationService);

  readonly category = model.required<ProductCategory | null>();
  readonly saved = output<void>();
  readonly cancelled = output<void>();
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
      badgeLabel: this.i18n.t('console.categories.previewCount', {
        count: this.i18n.formatNumber(999) ?? 999,
      }),
      status: item.active ? 'success' : 'mute',
      imageUrl: item.imageUrl || item.imagePath,
    };
  });

  async addColor(input: ColorPreset) {
    await this.store.addColor(input);
    this.form.color().value.set(input.hex);
    this.notify.success(this.i18n.t('console.categories.colorAdded'));
  }

  async removeIcon(input: string) {
    await this.store.removeIcon(input);
    const newSelected = this.store.icons()[0];
    this.form.icon().value.set(newSelected);
    this.notify.info(this.i18n.t('console.categories.iconRemoved'));
  }

  async addIcon(input: PosIcon) {
    await this.store.addIcon(input);
    this.form.icon().value.set(input);
    this.notify.success(this.i18n.t('console.categories.iconAdded'));
  }

  async removeColor(hex: string) {
    await this.store.removeColor(hex);
    const newSelected = this.store.colors()[0].hex;
    this.form.color().value.set(newSelected);
    this.notify.info(this.i18n.t('console.categories.colorRemoved'));
  }

  async submit(e: Event) {
    e.preventDefault();
    const id = this.category()?.id;
    this.isSubmitting.set(true);
    const formValue = this.form().value();
    try {
      if (this.editMode() && id) {
        await this.store.patchItem(id, formValue);
        this.notify.success(this.i18n.t('console.categories.updateSuccess'));
      } else {
        const resp = await this.store.addItem(formValue);
        this.category.set(resp);
        this.notify.success(this.i18n.t('console.categories.createSuccess'));
      }
      this.saved.emit();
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
      title: this.i18n.t('console.categories.deleteTitle'),
      subtitle: this.i18n.t('console.categories.deleteSubtitle'),
      message: this.i18n.t('console.categories.deleteMessage'),
      confirmText: this.i18n.t('console.categories.deleteConfirm'),
      cancelText: this.i18n.t('console.categories.deleteCancel'),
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
      this.notify.success(this.i18n.t('console.categories.removeSuccess'));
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
