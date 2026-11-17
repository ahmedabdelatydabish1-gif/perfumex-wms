import { Routes } from '@angular/router';

export const QUALITY_ROUTES: Routes = [
  {
    path: '',
    redirectTo: 'inspections',
    pathMatch: 'full',
  },
  {
    path: 'templates',
    loadComponent: () => import('./qc-templates/qc-templates.component').then((m) => m.QcTemplatesComponent),
  },
  {
    path: 'inspections',
    loadComponent: () => import('./qc-inspections/qc-inspections.component').then((m) => m.QcInspectionsComponent),
  },
  {
    path: 'ncrs',
    loadComponent: () => import('./ncrs/ncrs.component').then((m) => m.NcrsComponent),
  },
  {
    path: 'authenticity',
    loadComponent: () => import('./authenticity/authenticity.component').then((m) => m.AuthenticityComponent),
  },
];
