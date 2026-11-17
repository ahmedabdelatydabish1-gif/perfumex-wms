import { Routes } from "@angular/router";

export const OUTBOUND_ROUTES: Routes = [
  {
    path: "reservation",
    loadComponent: () => import("./reservation/reservation.component").then((m) => m.ReservationComponent),
  },
  {
    path: "waves",
    loadComponent: () => import("./wave-planning/wave-planning.component").then((m) => m.WavePlanningComponent),
  },
  {
    path: "picking",
    loadComponent: () => import("./picking/picking.component").then((m) => m.PickingComponent),
  },
  {
    path: "packing",
    loadComponent: () => import("./packing/packing.component").then((m) => m.PackingComponent),
  },
  {
    path: "kitting",
    loadComponent: () => import("./kitting/kitting.component").then((m) => m.KittingComponent),
  },
  {
    path: "dispatch",
    loadComponent: () => import("./dispatch/dispatch.component").then((m) => m.DispatchComponent),
  },
];
