import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '../../core/i18n/translate.pipe';

@Component({
  selector: 'app-platform-settings',
  standalone: true,
  imports: [TranslatePipe, CommonModule, FormsModule],
  template: `
    <div class="space-y-6">
      <div class="page-header">
        <div>
          <h1 class="page-title">{{ 'pg.settings.1' | t }}</h1>
          <p class="page-subtitle">Settings inherit from System → Company → Branch → Warehouse → Item level.</p>
        </div>
        <button class="px-4 py-2 bg-slate-600 text-white rounded hover:bg-slate-700 font-medium">Save Changes</button>
      </div>

      <div class="bg-white rounded shadow border overflow-hidden">
        <table class="w-full text-left border-collapse text-sm">
          <thead>
            <tr class="bg-gray-100 border-b text-gray-600">
              <th class="p-3">Setting Key</th>
              <th class="p-3">Effective Value</th>
              <th class="p-3">Inherited From</th>
              <th class="p-3">Description</th>
              <th class="p-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr class="border-b hover:bg-gray-50">
              <td class="p-3 font-mono font-medium">Inventory.FEFO.EnforceStrictly</td>
              <td class="p-3"><span class="px-2 py-0.5 bg-green-100 text-green-800 rounded font-semibold text-xs">TRUE</span></td>
              <td class="p-3 text-gray-500">System (Default)</td>
              <td class="p-3">Enforce First-Expired, First-Out allocation on all sales orders</td>
              <td class="p-3"><button class="text-slate-600 hover:underline">Override</button></td>
            </tr>
            <tr class="border-b hover:bg-gray-50">
              <td class="p-3 font-mono font-medium">PerfumeOps.DecantingMaxLossPercent</td>
              <td class="p-3 font-semibold">1.50%</td>
              <td class="p-3 text-slate-600 font-medium">Warehouse (Perfume Lab)</td>
              <td class="p-3">Loss threshold above which managerial approval is required</td>
              <td class="p-3"><button class="text-slate-600 hover:underline">Edit</button></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  `
})
export class SettingsComponent {}
