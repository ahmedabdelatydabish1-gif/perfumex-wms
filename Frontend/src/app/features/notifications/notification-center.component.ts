import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslatePipe } from '../../core/i18n/translate.pipe';

@Component({
  selector: 'app-notification-center',
  standalone: true,
  imports: [TranslatePipe, CommonModule],
  template: `
    <div class="space-y-6">
      <h1 class="page-title">{{ 'pg.notification-center.1' | t }}</h1>
      <div class="bg-white p-4 rounded shadow border space-y-3">
        <div class="p-3 bg-red-50 border-l-4 border-red-600 rounded flex justify-between items-center">
          <div>
            <span class="font-bold text-red-800">Critical Climate Alert:</span>
            <span class="text-red-700 ml-2">Zone C Flammables Temperature exceeded 25°C (Current: 27.2°C).</span>
          </div>
          <button class="text-xs bg-red-600 text-white px-2 py-1 rounded">Acknowledge</button>
        </div>
        <div class="p-3 bg-yellow-50 border-l-4 border-yellow-500 rounded flex justify-between items-center">
          <div>
            <span class="font-bold text-yellow-800">Low Stock Warning:</span>
            <span class="text-yellow-700 ml-2">Glass Sprayer 50ml below reorder threshold (Remaining: 240 units).</span>
          </div>
          <button class="text-xs bg-yellow-600 text-white px-2 py-1 rounded">View</button>
        </div>
      </div>
    </div>
  `
})
export class NotificationCenterComponent {}
