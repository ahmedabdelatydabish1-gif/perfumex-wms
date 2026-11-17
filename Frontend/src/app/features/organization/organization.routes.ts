import { Routes } from '@angular/router';
import { permissionGuard } from '../../core/auth/auth.guard';

export const ORGANIZATION_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'companies' },
  {
    path: 'companies',
    canActivate: [permissionGuard('Company.View')],
    loadComponent: () => import('./companies/companies.component').then((m) => m.CompaniesComponent),
  },
  {
    path: 'branches',
    canActivate: [permissionGuard('Branch.View')],
    loadComponent: () => import('./branches/branches.component').then((m) => m.BranchesComponent),
  },
];
