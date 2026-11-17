import { Routes } from '@angular/router';

export const TASKS_ROUTES: Routes = [
  {
    path: '',
    redirectTo: 'my-tasks',
    pathMatch: 'full',
  },
  {
    path: 'my-tasks',
    loadComponent: () => import('./my-tasks/my-tasks.component').then((m) => m.MyTasksComponent),
  },
  {
    path: 'supervisor-queue',
    loadComponent: () => import('./task-management/task-management.component').then((m) => m.TaskManagementComponent),
  },
  {
    path: 'putaway',
    loadComponent: () => import('./putaway/putaway.component').then((m) => m.PutawayComponent),
  },
  {
    path: 'relocation',
    loadComponent: () => import('./relocation/relocation.component').then((m) => m.RelocationComponent),
  },
  {
    path: 'transfers',
    loadComponent: () => import('./transfers/transfers.component').then((m) => m.TransfersComponent),
  },
  {
    path: 'exceptions',
    loadComponent: () => import('./exceptions/exceptions.component').then((m) => m.ExceptionsComponent),
  },
];
