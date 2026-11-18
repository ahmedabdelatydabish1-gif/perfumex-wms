import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

@Component({
  selector: 'app-counting',
  standalone: true,
  imports: [TranslatePipe, CommonModule, FormsModule],
  template: `
    <div class="space-y-6">
      <div class="flex justify-between items-center">
        <h1 class="page-title">{{ 'pg.counting.1' | t }}</h1>
        <div class="space-x-2">
          <button class="px-4 py-2 bg-slate-600 text-white rounded">New Cycle Count</button>
          <button class="px-4 py-2 bg-green-600 text-white rounded">Start Full Inventory</button>
        </div>
      </div>

      <div class="bg-white p-4 rounded shadow border">
        <h2 class="text-lg font-semibold mb-3">{{ 'pg.counting.x1' | t }}</h2>
        <table class="w-full text-left border-collapse">
          <thead>
            <tr class="border-b text-gray-600">
              <th class="py-2">Count #</th>
              <th>Scope</th>
              <th>Blind Count</th>
              <th>Threshold</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            <tr class="border-b hover:bg-gray-50">
              <td class="py-2 font-mono">CC-20261117-A01</td>
              <td>Velocity ABC (A-Items)</td>
              <td><span class="px-2 py-1 bg-yellow-100 text-yellow-800 rounded text-xs">Blind</span></td>
              <td>±3.0%</td>
              <td><span class="px-2 py-1 bg-slate-50 text-slate-800 rounded text-xs">In Progress</span></td>
              <td><button class="text-slate-600 underline">Record Scan</button></td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="bg-white p-4 rounded shadow border">
        <h2 class="text-lg font-semibold mb-3">{{ 'pg.counting.3' | t }}</h2>
        <p class="text-sm text-gray-500 mb-2">Review discrepancies before ledger posting and approval routing.</p>
        <div class="p-3 bg-gray-50 rounded border text-sm text-gray-700">
          No pending variance investigations requiring supervisor sign-off.
        </div>
      </div>
    </div>
  `
})
export class CountingComponent {}
