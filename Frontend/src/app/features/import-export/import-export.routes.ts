import { Routes } from '@angular/router';

export const IMPORT_EXPORT_ROUTES: Routes = [
  { path: 'center', loadComponent: () => import('./import-center.component').then(m => m.ImportCenterComponent) }
];
