import { Routes } from '@angular/router';

export const INBOUND_ROUTES: Routes = [
  {
    path: '',
    redirectTo: 'asn',
    pathMatch: 'full',
  },
  {
    path: 'asn',
    loadComponent: () => import('./asn-wizard/asn-wizard.component').then((m) => m.AsnWizardComponent),
  },
  {
    path: 'appointments',
    loadComponent: () => import('./appointments/appointments.component').then((m) => m.AppointmentsComponent),
  },
  {
    path: 'receiving',
    loadComponent: () => import('./receiving/receiving.component').then((m) => m.ReceivingComponent),
  },
  {
    path: 'scan',
    loadComponent: () => import('./scan/mobile-scan.page').then((m) => m.MobileScanPage),
  },
  {
    path: 'grn',
    loadComponent: () => import('./grn-list/grn-list.component').then((m) => m.GrnListComponent),
  },
  {
    path: 'cross-dock',
    loadComponent: () => import('./cross-docking/cross-docking.component').then((m) => m.CrossDockingComponent),
  },
  {
    path: 'returns',
    loadComponent: () => import('./supplier-returns/supplier-returns.component').then((m) => m.SupplierReturnsComponent),
  },
];
