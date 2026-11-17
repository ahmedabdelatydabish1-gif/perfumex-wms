import { Routes } from '@angular/router';

export const SALES_ORDERS_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./sales-orders-list/sales-orders-list.component').then((m) => m.SalesOrdersListComponent),
  },
  {
    path: 'create',
    loadComponent: () => import('./sales-order-create/sales-order-create.component').then((m) => m.SalesOrderCreateComponent),
  },
];
