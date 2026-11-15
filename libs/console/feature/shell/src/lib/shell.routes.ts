import { Routes } from "@angular/router";

export const consoleFeatureShellRoutes: Routes = [
  {
    path: "",
    title: (x) => `Welcome to ${x.title}`,
    loadComponent: async () => (await import("./shell")).Shell,
    children: [
      {
        path: "product-categories",
        title: "Product Categories",
        loadChildren: async () => {
          const mod = await import("@lib/console-feature-product-categories");
          return mod.consoleFeatureProductCategoriesRoutes;
        },
      },
      {
        path: "settings",
        title: "Settings",
        loadChildren: async () => {
          const mod = await import("@lib/console-feature-settings");
          return mod.consoleFeatureSettingsRoutes;
        },
      },
      {
        path: "",
        pathMatch: "full",
        redirectTo: "settings",
      },
    ],
  },
];
