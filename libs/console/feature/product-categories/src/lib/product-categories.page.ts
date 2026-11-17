import { Component, computed, effect, inject, signal, ViewEncapsulation } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { FormBuilder, ReactiveFormsModule, Validators } from "@angular/forms";
import { MatButtonModule } from "@angular/material/button";
import { MatButtonToggleModule } from "@angular/material/button-toggle";
import { MatCardModule } from "@angular/material/card";
import { MatFormFieldModule } from "@angular/material/form-field";
import { MatIconModule } from "@angular/material/icon";
import { MatInputModule } from "@angular/material/input";
import { MatSelectModule } from "@angular/material/select";
import { MatSlideToggleModule } from "@angular/material/slide-toggle";
import { MatSnackBar, MatSnackBarModule } from "@angular/material/snack-bar";
import { MatTableModule } from "@angular/material/table";
import { MatToolbarModule } from "@angular/material/toolbar";
import { MatTooltipModule } from "@angular/material/tooltip";

import { NgTemplateOutlet } from "@angular/common";
import { BreakpointService } from "@lib/console-core";
import { FilterPill } from "@lib/console-ui-filter-pill";
import { SimpleSearch } from "@lib/console-ui-simple-search";
import { SimpleTabs, TabOptions } from "@lib/console-ui-simple-tabs";

import { CategoriesGrid } from "./categories-grid/categories-grid";
import { CategoriesTable } from "./categories-table/categories-table";
import { AsideMode, FilterType, ProductCategory, ViewMode } from "./helper.type";
import { CategoryForm } from "./category-form/category-form";

@Component({
  selector: "pos-console-feature-product-categories-page",
  templateUrl: "./product-categories.page.html",
  styleUrl: "./product-categories.page.css",
  encapsulation: ViewEncapsulation.None,
  imports: [
    NgTemplateOutlet,
    ReactiveFormsModule,
    MatToolbarModule,
    MatButtonModule,
    MatIconModule,
    MatButtonToggleModule,
    MatTableModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule,
    MatTooltipModule,
    MatSnackBarModule,

    FilterPill,
    SimpleTabs,
    SimpleSearch,
    CategoriesGrid,
    CategoriesTable,
    CategoryForm,
  ],
})
export class ProductCategoriesPage {
  protected readonly bp = inject(BreakpointService);
  private readonly fb = inject(FormBuilder);
  private readonly snackBar = inject(MatSnackBar);

  // Curated POS Material Icons
  readonly posIcons: readonly string[] = [
    "local_cafe",
    "fastfood",
    "ramen_dining",
    "local_bar",
    "bakery_dining",
    "icecream",
    "memory",
    "headphones",
    "smartphone",
    "stadia_controller",
    "checkroom",
    "visibility",
    "medication",
    "science",
    "bolt",
    "build",
    "auto_awesome",
    "redeem",
  ];

  // Cyberpunk + M3 Color Swatches
  readonly cyberColors: readonly { name: string; hex: string }[] = [
    { name: "Cyber Cyan", hex: "#00F0FF" },
    { name: "Neon Magenta", hex: "#FF0055" },
    { name: "Acid Lime", hex: "#A3E635" },
    { name: "Electric Violet", hex: "#A855F7" },
    { name: "Solar Amber", hex: "#F59E0B" },
    { name: "Cobalt Pulse", hex: "#3B82F6" },
    { name: "Emerald Matrix", hex: "#10B981" },
    { name: "Coral Blaze", hex: "#F43F5E" },
  ];

  // Optional Cover Image Presets
  readonly imagePresets: readonly { label: string; url: string }[] = [
    { label: "None", url: "" },
    {
      label: "Neon Coffee",
      url: "https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=600&q=80",
    },
    {
      label: "Cyber Ramen",
      url: "https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=600&q=80",
    },
    {
      label: "Hardware",
      url: "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=600&q=80",
    },
    {
      label: "Streetwear",
      url: "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?auto=format&fit=crop&w=600&q=80",
    },
  ];

  readonly routingOptions: readonly string[] = [
    "BARISTA_BAR • TAX 10%",
    "KITCHEN_01 • TAX 10%",
    "RETAIL_DESK • TAX 11%",
    "PHARMA_SAFE • TAX 0%",
    "ARCADE_NODE • TAX 15%",
  ];

  readonly tabOptions: TabOptions = [
    { label: "Cards", value: "cards", icon: "grid_view" },
    { label: "Table", value: "table", icon: "table_rows" },
  ];

  readonly filterOptions: readonly { label: string; value: FilterType }[] = [
    { label: "All Categories", value: "all" },
    { label: "Active", value: "active" },
    { label: "Has Image", value: "with-image" },
    { label: "Icon Only", value: "no-image" },
  ];

  readonly displayedColumns: string[] = ["category", "code", "visual", "routing", "skus", "status"];

  // Core Application Signals
  readonly isDarkMode = signal<boolean>(true);
  readonly viewMode = signal<ViewMode>("table");
  readonly activeFilter = signal<FilterType>("all");
  readonly searchQuery = signal<string>("");
  readonly asideMode = signal<AsideMode>("edit");
  readonly selectedCategoryId = signal<string>("cat-101");

  readonly categories = signal<ProductCategory[]>([
    {
      id: "cat-101",
      code: "CAT-BRW",
      name: "Cyber Brews & Nitro",
      icon: "local_cafe",
      color: "#00F0FF",
      image:
        "https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=600&q=80",
      itemCount: 28,
      routing: "BARISTA_BAR • TAX 10%",
      active: true,
    },
    {
      id: "cat-102",
      code: "CAT-SYN",
      name: "Street Synth Snacks",
      icon: "ramen_dining",
      color: "#FF0055",
      image:
        "https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=600&q=80",
      itemCount: 42,
      routing: "KITCHEN_01 • TAX 10%",
      active: true,
    },
    {
      id: "cat-103",
      code: "CAT-NRG",
      name: "Neural Hardware",
      icon: "memory",
      color: "#A855F7",
      image:
        "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=600&q=80",
      itemCount: 19,
      routing: "RETAIL_DESK • TAX 11%",
      active: true,
    },
    {
      id: "cat-104",
      code: "CAT-BIO",
      name: "Bio-Med & Stimulants",
      icon: "medication",
      color: "#10B981",
      image: "",
      itemCount: 15,
      routing: "PHARMA_SAFE • TAX 0%",
      active: true,
    },
    {
      id: "cat-105",
      code: "CAT-APP",
      name: "Holo-Tech Apparel",
      icon: "checkroom",
      color: "#F59E0B",
      image:
        "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?auto=format&fit=crop&w=600&q=80",
      itemCount: 34,
      routing: "RETAIL_DESK • TAX 11%",
      active: true,
    },
    {
      id: "cat-106",
      code: "CAT-ARC",
      name: "Retro Arcade Gear",
      icon: "stadia_controller",
      color: "#A3E635",
      image: "",
      itemCount: 11,
      routing: "ARCADE_NODE • TAX 15%",
      active: false,
    },
  ]);

  // Reactive Form for Create / Edit
  readonly categoryForm = this.fb.nonNullable.group({
    name: ["Cyber Brews & Nitro", [Validators.required, Validators.maxLength(34)]],
    code: ["CAT-BRW", [Validators.maxLength(14)]],
    routing: ["BARISTA_BAR • TAX 10%"],
    icon: ["local_cafe"],
    color: ["#00F0FF"],
    image: [
      "https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=600&q=80",
    ],
    active: [true],
  });

  // Convert Reactive Form ValueChanges into a Signal for Live POS Preview
  private readonly formValues = toSignal(this.categoryForm.valueChanges, {
    initialValue: this.categoryForm.getRawValue(),
  });

  // Derived Telemetry & Filtering Signals
  readonly activeCount = computed(() => this.categories().filter((c) => c.active).length);

  readonly totalSkus = computed(() => this.categories().reduce((sum, c) => sum + c.itemCount, 0));

  readonly filteredCategories = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const filter = this.activeFilter();

    return this.categories().filter((cat) => {
      if (filter === "active" && !cat.active) return false;
      if (filter === "with-image" && !cat.image) return false;
      if (filter === "no-image" && cat.image) return false;

      if (query) {
        return (
          cat.name.toLowerCase().includes(query) ||
          cat.code.toLowerCase().includes(query) ||
          cat.routing.toLowerCase().includes(query)
        );
      }
      return true;
    });
  });

  readonly selectedCategory = computed(
    () => this.categories().find((c) => c.id === this.selectedCategoryId()) ?? null,
  );

  readonly activeItemCount = computed(() =>
    this.asideMode() === "create" ? 0 : (this.selectedCategory()?.itemCount ?? 0),
  );

  // Live Preview Computed Signals
  readonly previewName = computed(() => this.formValues().name?.trim() || "Untitled Category");
  readonly previewCode = computed(() => this.formValues().code?.trim().toUpperCase() || "CAT-NEW");
  readonly previewRouting = computed(() => this.formValues().routing || "RETAIL_DESK • TAX 11%");
  readonly previewIcon = computed(() => this.formValues().icon || "bolt");
  readonly previewColor = computed(() => this.formValues().color || "#00F0FF");
  readonly previewImage = computed(() => this.formValues().image?.trim() || "");
  readonly previewActive = computed(() => this.formValues().active ?? true);

  readonly previewScrimBackground = computed(() => {
    const color = this.previewColor();
    const hasImg = Boolean(this.previewImage());
    return hasImg
      ? `linear-gradient(135deg, rgba(10, 12, 20, 0.85) 0%, ${this.hexToRgba(color, 0.35)} 100%)`
      : `linear-gradient(135deg, #101320 0%, ${this.hexToRgba(color, 0.38)} 100%)`;
  });

  constructor() {
    // Sync initial selected category into the form
    effect(() => {
      const mode = this.asideMode();
      const current = this.selectedCategory();
      if (mode === "edit" && current) {
        this.categoryForm.patchValue(
          {
            name: current.name,
            code: current.code,
            routing: current.routing,
            icon: current.icon,
            color: current.color,
            image: current.image,
            active: current.active,
          },
          { emitEvent: true },
        );
      }
    });
  }

  toggleTheme(): void {
    this.isDarkMode.update((v) => !v);
  }

  onSearchInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.searchQuery.set(target.value);
  }

  clearSearch(): void {
    this.searchQuery.set("");
  }

  isCategorySelected(id: string): boolean {
    return this.asideMode() === "edit" && this.selectedCategoryId() === id;
  }

  selectCategory(cat: ProductCategory): void {
    this.asideMode.set("edit");
    this.selectedCategoryId.set(cat.id);
  }

  enterCreateMode(): void {
    this.asideMode.set("create");
    const randomSwatch = this.cyberColors[Math.floor(Math.random() * this.cyberColors.length)].hex;
    this.categoryForm.reset({
      name: "",
      code: `CAT-${Math.floor(100 + Math.random() * 899)}`,
      routing: "RETAIL_DESK • TAX 11%",
      icon: "bolt",
      color: randomSwatch,
      image: "",
      active: true,
    });
  }

  cancelCreateMode(): void {
    this.asideMode.set("edit");
  }

  onColorPickerChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.categoryForm.controls.color.setValue(input.value);
  }

  onSubmit(): void {
    if (this.categoryForm.invalid) return;
    const raw = this.categoryForm.getRawValue();
    const cleanName = raw.name.trim();
    if (!cleanName) return;

    const payload = {
      name: cleanName,
      code: raw.code.trim().toUpperCase() || "CAT-GEN",
      routing: raw.routing,
      icon: raw.icon,
      color: raw.color,
      image: raw.image.trim(),
      active: raw.active,
    };

    if (this.asideMode() === "create") {
      const created: ProductCategory = {
        id: `cat-${Date.now()}`,
        itemCount: 0,
        ...payload,
      };
      this.categories.update((list) => [created, ...list]);
      this.selectedCategoryId.set(created.id);
      this.asideMode.set("edit");
      this.notify(`CREATED NODE: ${created.name.toUpperCase()}`);
    } else {
      const targetId = this.selectedCategoryId();
      this.categories.update((list) =>
        list.map((item) => (item.id === targetId ? { ...item, ...payload } : item)),
      );
      this.notify(`UPDATED: ${payload.name.toUpperCase()}`);
    }
  }

  deleteSelectedCategory(): void {
    if (this.categories().length <= 1) {
      this.notify("CANNOT DELETE LAST REMAINING CATEGORY");
      return;
    }
    const target = this.selectedCategory();
    const remaining = this.categories().filter((c) => c.id !== this.selectedCategoryId());
    this.categories.set(remaining);
    this.selectedCategoryId.set(remaining[0].id);
    this.notify(`REMOVED: ${target?.name.toUpperCase() ?? "NODE"}`);
  }

  hexToRgba(hex: string, alpha: number): string {
    let clean = hex.replace("#", "");
    if (clean.length === 3) {
      clean = clean
        .split("")
        .map((c) => c + c)
        .join("");
    }
    const num = parseInt(clean, 16);
    if (isNaN(num)) return `rgba(0, 240, 255, ${alpha})`;
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  private notify(message: string): void {
    this.snackBar.open(message, "OK", {
      duration: 2600,
      horizontalPosition: "center",
      verticalPosition: "bottom",
    });
  }
}
