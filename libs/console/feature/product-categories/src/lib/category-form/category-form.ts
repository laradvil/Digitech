import {
  booleanAttribute,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
  ViewEncapsulation,
} from "@angular/core";
import { form, FormField } from "@angular/forms/signals";
import { MatButtonModule } from "@angular/material/button";
import { MatFormFieldModule } from "@angular/material/form-field";
import { MatIcon } from "@angular/material/icon";
import { MatSlideToggleModule } from "@angular/material/slide-toggle";
import { MatTooltipModule } from "@angular/material/tooltip";
import { MatInputModule } from "@angular/material/input";
import { SimpleItemCard, SimpleItemCardConfig } from "@lib/console-ui-simple-item-card";
import type { ProductCategory } from "../helper.type";

type FormValue = Omit<ProductCategory, "id">;
type Color = { name: string; hex: string };

// cyberpunk + m3 color swatches
const colors: Color[] = [
  { name: "Cyber Cyan", hex: "#00F0FF" },
  { name: "Neon Magenta", hex: "#FF0055" },
  { name: "Acid Lime", hex: "#A3E635" },
  { name: "Electric Violet", hex: "#A855F7" },
  { name: "Solar Amber", hex: "#F59E0B" },
  { name: "Cobalt Pulse", hex: "#3B82F6" },
  { name: "Emerald Matrix", hex: "#10B981" },
  { name: "Coral Blaze", hex: "#F43F5E" },
];

const randomSwatch = colors[Math.floor(Math.random() * colors.length)].hex;

const defaultValue: FormValue = {
  name: "",
  code: `CAT-${Math.floor(100 + Math.random() * 899)}`,
  routing: "RETAIL_DESK • TAX 11%",
  icon: "bolt",
  color: randomSwatch,
  image: "",
  itemCount: 0,
  active: true,
};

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
    MatIcon,
    FormField,
    SimpleItemCard,
  ],
})
export class CategoryForm {
  readonly delete = output<void>();
  readonly category = input.required<ProductCategory | null>();
  readonly editMode = input<boolean>(false, { transform: booleanAttribute });
  readonly formModel = signal<FormValue>(defaultValue);

  readonly form = form(this.formModel);

  readonly cardConfig = computed<SimpleItemCardConfig>(() => {
    const item = this.formModel();
    return {
      title: item.name,
      subtitle: item.routing,
      iconName: item.icon,
      hexColor: item.color,
      badgeLabel: `${item.itemCount} ITEMS`,
      status: item.active ? "success" : "mute",
      imageUrl: item.image,
    };
  });

  protected readonly syncForm = effect(() => {
    const category = this.category();
    if (this.editMode() && category) {
      this.formModel.set(category);
    }
  });

  readonly cyberColors = colors;
  readonly routingOptions: readonly string[] = [
    "BARISTA_BAR • TAX 10%",
    "KITCHEN_01 • TAX 10%",
    "RETAIL_DESK • TAX 11%",
    "PHARMA_SAFE • TAX 0%",
    "ARCADE_NODE • TAX 15%",
  ];

  readonly posIcons: readonly string[] = [
    "add_box",
    "bakery_dining",
    "cake",
    "coffee",
    "cookie",
    "emoji_food_beverage",
    "fastfood",
    "icecream",
    "local_bar",
    "local_cafe",
    "lunch_dining",
    "ramen_dining",
    "restaurant",
    "set_meal",
  ];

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
}
