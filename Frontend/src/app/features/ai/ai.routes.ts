import { Routes } from '@angular/router';
import { permissionGuard } from '../../core/auth/auth.guard';

/** The AI pages (docs/AI_HOOKUP.md CP-7): /ai/control-tower, /ai/vision, /ai/policy. */
export const AI_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'control-tower' },
  {
    path: 'control-tower',
    canActivate: [permissionGuard('Ai.Cards.View')],
    loadComponent: () => import('./ai-control-tower.page').then((m) => m.AiControlTowerPage),
  },
  {
    path: 'vision',
    canActivate: [permissionGuard('Vision.Events.View')],
    loadComponent: () => import('./ai-vision.page').then((m) => m.AiVisionPage),
  },
  {
    path: 'plans',
    canActivate: [permissionGuard('Ai.Plans.Run')],
    loadComponent: () => import('./ai-plans.page').then((m) => m.AiPlansPage),
  },
  {
    path: 'demo-tour',
    canActivate: [permissionGuard('Ai.Cards.View')],
    loadComponent: () => import('./demo-tour.page').then((m) => m.DemoTourPage),
  },
  {
    path: 'policy',
    canActivate: [permissionGuard('Ai.Cards.View')],
    loadComponent: () => import('./ai-pages').then((m) => m.AiPolicyPage),
  },
];
