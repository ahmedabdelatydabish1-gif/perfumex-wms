import { Routes } from '@angular/router';

export const INVENTORY_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./stock-overview/stock-overview.component').then((m) => m.StockOverviewComponent),
  },
  {
    path: 'home',
    loadComponent: () =>
      import('./inventory-home/inventory-home.component').then((m) => m.InventoryHomeComponent),
  },
  {
    path: 'ledger',
    loadComponent: () =>
      import('./stock-ledger/stock-ledger.component').then((m) => m.StockLedgerComponent),
  },
  {
    path: 'quarantine',
    loadComponent: () =>
      import('./quarantine-stock/quarantine-stock.component').then((m) => m.QuarantineStockComponent),
  },
  {
    path: 'batches',
    loadComponent: () =>
      import('./batch-management/batch-management.component').then((m) => m.BatchManagementComponent),
  },
  {
    path: 'recalls',
    loadComponent: () => import('./recalls/recalls.page').then((m) => m.RecallsPage),
  },
  {
    path: 'recalls/:id',
    loadComponent: () => import('./recalls/recalls.page').then((m) => m.RecallsPage),
  },
  {
    path: 'batches/:id/genealogy',
    loadComponent: () => import('./batch-genealogy/batch-genealogy.page').then((m) => m.BatchGenealogyPage),
  },
  {
    path: 'brand-rules',
    loadComponent: () =>
      import('./brand-batch-rules/brand-batch-rules.component').then((m) => m.BrandBatchRulesComponent),
  },
  {
    path: 'serials',
    loadComponent: () =>
      import('./serial-tracking/serial-tracking.component').then((m) => m.SerialTrackingComponent),
  },
  {
    path: 'expiry',
    loadComponent: () =>
      import('./expiry-aging/expiry-aging.component').then((m) => m.ExpiryAgingComponent),
  },
  {
    path: 'packaging',
    loadComponent: () =>
      import('./packaging-units/packaging-units.component').then((m) => m.PackagingUnitsComponent),
  },
  {
    path: 'replenishment',
    loadComponent: () =>
      import('./replenishment/replenishment.component').then((m) => m.ReplenishmentComponent),
  },
  {
    path: 'counting',
    loadComponent: () => import('./counting/counting.component').then((m) => m.CountingComponent),
  },
];
