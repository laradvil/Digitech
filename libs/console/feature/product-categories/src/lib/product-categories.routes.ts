import { Routes } from "@angular/router";

export const consoleFeatureProductCategoriesRoutes: Routes = [
  {
    path: "",
    loadComponent: async () => {
      const mod = await import("./product-categories.page");
      return mod.ProductCategoriesPage;
    },
  },
];
