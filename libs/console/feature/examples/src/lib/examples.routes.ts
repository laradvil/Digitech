import { Routes } from "@angular/router";

export const consoleFeatureExamplesRoutes: Routes = [
  {
    path: "",
    title: "Examples",
    loadComponent: async () => {
      const mod = await import("./examples.page");
      return mod.ExamplesPage;
    },
  },
];
