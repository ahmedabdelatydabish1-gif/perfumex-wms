import { Routes } from '@angular/router';
import { ShellComponent } from './core/shell/shell.component';

export const routes: Routes = [
  {
    path: '',
    component: ShellComponent,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'inventory' },
      {
        path: 'inventory',
        loadChildren: () =>
          import('./features/inventory/inventory.routes').then((m) => m.INVENTORY_ROUTES),
      },
      {
        path: 'style-guide',
        loadComponent: () =>
          import('./features/style-guide/style-guide.component').then((m) => m.StyleGuideComponent),
      },
      { path: '**', redirectTo: 'inventory' },
    ],
  },
];
