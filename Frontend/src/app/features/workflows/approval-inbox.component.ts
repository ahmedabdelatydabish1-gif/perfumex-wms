import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '../../core/i18n/translate.pipe';

@Component({
  selector: 'app-approval-inbox',
  standalone: true,
  imports: [TranslatePipe, CommonModule, FormsModule],
  template: `
    <div class="space-y-6">
      <h1 class="page-title">{{ 'pg.approval-inbox.1' | t }}</h1>
      <div class="bg-white p-4 rounded shadow border">
        <div class="flex space-x-4 mb-4">
          <input type="text" placeholder="Filter requests..." class="border p-2 rounded w-64" />
          <select class="border p-2 rounded">
            <option>All Entity Types</option>
            <option>Stock Adjustment</option>
            <option>Write-Off</option>
            <option>Batch Recall</option>
            <option>Decanting Loss</option>
          </select>
        </div>
        <table class="w-full text-left border-collapse">
          <thead>
            <tr class="border-b text-gray-600">
              <th class="py-2">Request #</th>
              <th>Entity</th>
              <th>Requester</th>
              <th>Type</th>
              <th>Due Date</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            <tr class="border-b hover:bg-gray-50">
              <td class="py-2 font-mono">APR-20261117-092</td>
              <td>Stock Adjustment ($1,450.00)</td>
              <td>Warehouse Supervisor</td>
              <td>Sequential (Level 1/2)</td>
              <td class="text-red-600">In 4 hours</td>
              <td class="space-x-2">
                <button class="px-3 py-1 bg-green-600 text-white rounded text-xs">Approve</button>
                <button class="px-3 py-1 bg-red-600 text-white rounded text-xs">Reject</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  `
})
export class ApprovalInboxComponent {}
