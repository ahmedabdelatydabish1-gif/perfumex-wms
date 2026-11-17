import { Routes } from '@angular/router';

export const MASTER_DATA_ROUTES: Routes = [
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'manufacturers',
  },
  {
    path: 'manufacturers',
    loadComponent: () => import('./manufacturers/manufacturers.component').then((m) => m.ManufacturersComponent),
    title: 'Manufacturers | Perfumex WMS',
  },
  {
    path: 'uoms',
    loadComponent: () => import('./uoms/uoms.component').then((m) => m.UomsComponent),
    title: 'Units of Measure | Perfumex WMS',
  },
];
