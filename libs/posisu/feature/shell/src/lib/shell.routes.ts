import { Routes } from "@angular/router";

export const routes: Routes = [
  {
    path: "",
    title: (x) => `Welcome to ${x.title}`,
    loadComponent: async () => (await import("./shell")).Shell,
    children: [],
  },
];
