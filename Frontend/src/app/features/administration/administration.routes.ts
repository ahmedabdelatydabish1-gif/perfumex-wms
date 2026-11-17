import { Routes } from '@angular/router';
import { permissionGuard } from '../../core/auth/auth.guard';

export const ADMINISTRATION_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'users' },
  {
    path: 'users',
    canActivate: [permissionGuard('User.View')],
    loadComponent: () => import('./users/users.component').then((m) => m.UsersComponent),
  },
  {
    path: 'roles',
    canActivate: [permissionGuard('Role.View')],
    loadComponent: () => import('./roles/roles-matrix.component').then((m) => m.RolesMatrixComponent),
  },
  {
    path: 'security',
    canActivate: [permissionGuard('Audit.View')],
    loadComponent: () => import('./security/security.component').then((m) => m.SecurityComponent),
  },
];
