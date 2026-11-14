import { Routes } from "@angular/router";

export const routes: Routes = [
  // {
  //   path: 'examples',
  //   title: 'Examples',
  //   loadChildren: async () => (await import('@pos/examples')).routes,
  // },
  {
    path: "pos",
    title: "Posisu",
    loadChildren: async () => (await import("@lib/posisu-feature-shell")).routes,
  },
  {
    path: "",
    redirectTo: "pos",
    pathMatch: "full",
  },
];
