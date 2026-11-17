import { Routes } from '@angular/router';

export const PLATFORM_ROUTES: Routes = [
  { path: 'settings', loadComponent: () => import('./settings.component').then(m => m.SettingsComponent) },
  { path: 'sequences', loadComponent: () => import('./numbering-sequences.component').then(m => m.NumberingSequencesComponent) },
  { path: 'search', loadComponent: () => import('./global-search.component').then(m => m.GlobalSearchComponent) },
  { path: 'health', loadComponent: () => import('./system-health.component').then(m => m.SystemHealthComponent) }
];
