import { Routes } from '@angular/router';

export const REPORTS_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./reports-center.component').then(m => m.ReportsCenterComponent) },
  { path: 'kpi-dashboard', loadComponent: () => import('./kpi-dashboard.component').then(m => m.KpiDashboardComponent) }
];
