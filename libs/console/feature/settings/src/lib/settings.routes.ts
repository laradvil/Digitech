import { Routes } from "@angular/router";

export const consoleFeatureSettingsRoutes: Routes = [
  {
    path: "",
    loadComponent: async () => {
      const mod = await import("./settings.page");
      return mod.SettingsPage;
    },
  },
];
