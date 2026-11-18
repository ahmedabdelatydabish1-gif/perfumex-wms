import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '../../core/i18n/translate.pipe';

@Component({
  selector: 'app-labor-productivity',
  standalone: true,
  imports: [TranslatePipe, CommonModule, FormsModule],
  template: `
    <div class="space-y-6">
      <h1 class="page-title">{{ 'pg.labor-productivity.1' | t }}</h1>
      <div class="grid grid-cols-4 gap-4">
        <div class="bg-white p-4 rounded shadow border text-center">
          <div class="text-gray-500 text-xs">Total Active Labor</div>
          <div class="text-2xl font-bold mt-1">24 Workers</div>
        </div>
        <div class="bg-white p-4 rounded shadow border text-center">
          <div class="text-gray-500 text-xs">Avg Picking Time</div>
          <div class="text-2xl font-bold mt-1">42 sec / line</div>
        </div>
        <div class="bg-white p-4 rounded shadow border text-center">
          <div class="text-gray-500 text-xs">Receiving Throughput</div>
          <div class="text-2xl font-bold mt-1">118 lines / hr</div>
        </div>
        <div class="bg-white p-4 rounded shadow border text-center">
          <div class="text-gray-500 text-xs">Pick Accuracy Rate</div>
          <div class="text-2xl font-bold mt-1 text-green-600">99.8%</div>
        </div>
      </div>
      <div class="bg-white p-4 rounded shadow border">
        <h2 class="font-semibold mb-3">{{ 'pg.labor-productivity.2' | t }}</h2>
        <table class="w-full text-left border-collapse">
          <thead>
            <tr class="border-b text-gray-600">
              <th class="py-2">Worker</th>
              <th>Shift</th>
              <th>Current Zone</th>
              <th>Active Task</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            <tr class="border-b hover:bg-gray-50">
              <td class="py-2 font-medium">Ahmed Hassan</td>
              <td>Morning (08:00 - 16:00)</td>
              <td>Zone B (Fragrance Racks)</td>
              <td>Cluster Pick #WP-104</td>
              <td><span class="px-2 py-1 bg-green-100 text-green-800 rounded text-xs">Active</span></td>
              <td><button class="text-slate-600 underline text-xs">Reassign Zone</button></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  `
})
export class LaborProductivityComponent {}
