import { Routes } from "@angular/router";

export const consoleFeatureShellRoutes: Routes = [
  {
    path: "",
    title: (x) => `Welcome to ${x.title}`,
    loadComponent: async () => (await import("./shell")).Shell,
    children: [],
  },
];
