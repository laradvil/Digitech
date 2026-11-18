import { ImagePreset } from "@lib/shared-domain";

function makeUrl(name: string): string {
  return `https://images.unsplash.com/${name}?auto=format&fit=crop&w=360&q=80`;
}

export const PRODUCT_CATEGORY_IMAGE_PRESETS: ImagePreset[] = [
  {
    label: "None",
    url: "",
  },
  {
    label: "Coffee",
    url: makeUrl("vector-1768952624832-c2059ca74a5f"),
  },
  {
    label: "Foods",
    url: makeUrl("vector-1740294799662-8407742d8edc"),
  },
  {
    label: "Ramen",
    url: makeUrl("vector-1775447260935-38eff2f83f4a"),
  },
  {
    label: "Tea",
    url: makeUrl("vector-1768868054928-2dcb36045018"),
  },
  {
    label: "Cakes",
    url: makeUrl("vector-1761471761803-691dc2b597bb"),
  },
] as const;
