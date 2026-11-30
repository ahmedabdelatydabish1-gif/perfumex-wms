import { Routes } from '@angular/router';
import { authGuard, permissionGuard } from './core/auth/auth.guard';
import { ShellComponent } from './core/shell/shell.component';

export const routes: Routes = [
  { path: 'login', loadComponent: () => import('./features/auth/login.component').then((m) => m.LoginComponent) },
  {
    path: '', component: ShellComponent, canActivate: [authGuard], children: [
      { path: '', pathMatch: 'full', redirectTo: 'inventory' },
      { path: 'inventory', loadChildren: () => import('./features/inventory/inventory.routes').then((m) => m.INVENTORY_ROUTES) },
      { path: 'master-data', loadChildren: () => import('./features/master-data/master-data.routes').then((m) => m.MASTER_DATA_ROUTES) },
      { path: 'organization', loadChildren: () => import('./features/organization/organization.routes').then((m) => m.ORGANIZATION_ROUTES) },
      { path: 'administration', loadChildren: () => import('./features/administration/administration.routes').then((m) => m.ADMINISTRATION_ROUTES) },
      { path: 'style-guide', loadComponent: () => import('./features/style-guide/style-guide.component').then((m) => m.StyleGuideComponent) },
      { path: 'inbound', loadChildren: () => import('./features/inbound/inbound.routes').then((m) => m.INBOUND_ROUTES) },
      { path: 'quality', loadChildren: () => import('./features/quality/quality.routes').then((m) => m.QUALITY_ROUTES) },
      { path: 'tasks', loadChildren: () => import('./features/tasks/tasks.routes').then((m) => m.TASKS_ROUTES) },
      { path: 'sales-orders', loadChildren: () => import('./features/sales-orders/sales-orders.routes').then((m) => m.SALES_ORDERS_ROUTES) },
      { path: 'production-warehouse', loadComponent: () => import('./features/production/production-warehouse.component').then(m => m.ProductionWarehouseComponent) },
      { path: 'returns-management', loadComponent: () => import('./features/returns/returns-management.component').then(m => m.ReturnsManagementComponent) },
      { path: 'approvals', loadComponent: () => import('./features/workflows/approval-inbox.component').then(m => m.ApprovalInboxComponent) },
      { path: 'workflows', loadComponent: () => import('./features/workflows/workflow-builder.component').then(m => m.WorkflowBuilderComponent) },
      { path: 'documents', loadComponent: () => import('./features/documents/document-center.component').then(m => m.DocumentCenterComponent) },
      { path: 'notifications', loadComponent: () => import('./features/notifications/notification-center.component').then(m => m.NotificationCenterComponent) },
      { path: 'labor', loadComponent: () => import('./features/labor/labor-productivity.component').then(m => m.LaborProductivityComponent) },
      { path: 'safety', loadComponent: () => import('./features/safety/safety-hse.component').then(m => m.SafetyHseComponent) },
      { path: 'integrations', loadComponent: () => import('./features/integration/integration-hub.component').then(m => m.IntegrationHubComponent) },
      { path: 'outbound', loadChildren: () => import('./features/outbound/outbound.routes').then((m) => m.OUTBOUND_ROUTES) },
      { path: 'reports', loadChildren: () => import('./features/reports/reports.routes').then((m) => m.REPORTS_ROUTES) },
      { path: 'platform', loadChildren: () => import('./features/platform/platform.routes').then((m) => m.PLATFORM_ROUTES) },
      { path: 'import-export', loadChildren: () => import('./features/import-export/import-export.routes').then((m) => m.IMPORT_EXPORT_ROUTES) },
      { path: 'item-safety', canActivate: [permissionGuard('Item.View')], loadComponent: () => import('./features/master-data/item-safety.page').then((m) => m.ItemSafetyPage) },
      { path: 'delivery-proof', canActivate: [permissionGuard('Dispatch.Edit')], loadComponent: () => import('./features/outbound/delivery-proof.page').then((m) => m.DeliveryProofPage) },
      { path: 'report-schedules', canActivate: [permissionGuard('Report.View')], loadComponent: () => import('./features/reports/report-schedules.page').then((m) => m.ReportSchedulesPage) },
      { path: 'shipping-documents', canActivate: [permissionGuard('Shipments.View')], loadComponent: () => import('./features/outbound/shipping-documents.page').then((m) => m.ShippingDocumentsPage) },
      { path: 'erp', canActivate: [permissionGuard('Integration.View')], loadComponent: () => import('./features/integration/erp.page').then((m) => m.ErpPage) },
      { path: 'compliance-records', canActivate: [permissionGuard('Safety.View')], loadComponent: () => import('./features/safety/compliance-records.page').then((m) => m.ComplianceRecordsPage) },
      { path: 'ai', loadChildren: () => import('./features/ai/ai.routes').then((m) => m.AI_ROUTES) },
      { path: '**', redirectTo: 'inventory' },
    ],
  },
];
