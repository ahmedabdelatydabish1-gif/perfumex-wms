import { Routes } from '@angular/router';
import { authGuard } from './core/auth/auth.guard';
import { ShellComponent } from './core/shell/shell.component';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login.component').then((m) => m.LoginComponent),
  },
  {
    path: '',
    component: ShellComponent,
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'inventory' },
      {
        path: 'inventory',
        loadChildren: () => import('./features/inventory/inventory.routes').then((m) => m.INVENTORY_ROUTES),
      },
      {
        path: 'master-data',
        loadChildren: () => import('./features/master-data/master-data.routes').then((m) => m.MASTER_DATA_ROUTES),
      },
      {
        path: 'organization',
        loadChildren: () => import('./features/organization/organization.routes').then((m) => m.ORGANIZATION_ROUTES),
      },
      {
        path: 'administration',
        loadChildren: () => import('./features/administration/administration.routes').then((m) => m.ADMINISTRATION_ROUTES),
      },
      {
        path: 'style-guide',
        loadComponent: () => import('./features/style-guide/style-guide.component').then((m) => m.StyleGuideComponent),
      },
            {
        path: 'inbound',
        loadChildren: () => import('./features/inbound/inbound.routes').then((m) => m.INBOUND_ROUTES),
      },
      {
        path: 'quality',
        loadChildren: () => import('./features/quality/quality.routes').then((m) => m.QUALITY_ROUTES),
      },
            {
        path: 'tasks',
        loadChildren: () => import('./features/tasks/tasks.routes').then((m) => m.TASKS_ROUTES),
      },
            {
        path: 'sales-orders',
        loadChildren: () => import('./features/sales-orders/sales-orders.routes').then((m) => m.SALES_ORDERS_ROUTES),
      },
            {
          {
    path: 'perfume-ops',
    children: [
      { path: 'decanting', loadComponent: () => import('./features/perfume-ops/decanting/decanting.component').then(m => m.DecantingComponent) },
      { path: 'bulk-oils', loadComponent: () => import('./features/perfume-ops/bulk-oils/bulk-oils.component').then(m => m.BulkOilsComponent) }
    ]
  },
  {
    path: 'production-warehouse',
    loadComponent: () => import('./features/production/production-warehouse.component').then(m => m.ProductionWarehouseComponent)
  },
  {
    path: 'returns-management',
    loadComponent: () => import('./features/returns/returns-management.component').then(m => m.ReturnsManagementComponent)
  },
  { path: 'outbound',
        loadChildren: () => import('./features/outbound/outbound.routes').then((m) => m.OUTBOUND_ROUTES),
      },
      { path: '**', redirectTo: 'inventory' },
    ],
  },
];
