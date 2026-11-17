import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ReportsService } from './reports.service';

@Component({
  selector: 'app-reports-center',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="p-6 space-y-6">
      <div class="flex justify-between items-center">
        <div>
          <h1 class="text-2xl font-bold text-gray-800">Warehouse Reports Center</h1>
          <p class="text-sm text-gray-500">Comprehensive reporting across inventory, inbound, outbound, perfume ops, and quality.</p>
        </div>
        <div class="flex gap-2">
          <button (click)="exportCurrent('Excel')" class="px-4 py-2 bg-green-700 text-white rounded hover:bg-green-800 font-medium">Export Excel</button>
          <button (click)="exportCurrent('PDF')" class="px-4 py-2 bg-blue-700 text-white rounded hover:bg-blue-800 font-medium">Export PDF</button>
        </div>
      </div>

      <!-- Filters Row -->
      <div class="bg-white p-4 rounded-lg shadow border grid grid-cols-4 gap-4">
        <div>
          <label class="block text-xs font-semibold text-gray-600 mb-1">Report Category</label>
          <select [(ngModel)]="selectedCategory" class="w-full border rounded p-2 text-sm">
            <option value="inventory">Inventory On-Hand & Aging</option>
            <option value="brand">Brand Authenticity & Review</option>
            <option value="inbound">Inbound & Receiving Variance</option>
            <option value="outbound">Outbound Fulfillment & Picking</option>
            <option value="transfers">Inter-Warehouse Transfers</option>
            <option value="perfume-ops">Perfume Decanting & Bulk Oils</option>
            <option value="counting">Cycle Count & Discrepancies</option>
            <option value="labor">Labor Productivity</option>
          </select>
        </div>
        <div>
          <label class="block text-xs font-semibold text-gray-600 mb-1">Start Date</label>
          <input type="date" [(ngModel)]="startDate" class="w-full border rounded p-2 text-sm" />
        </div>
        <div>
          <label class="block text-xs font-semibold text-gray-600 mb-1">End Date</label>
          <input type="date" [(ngModel)]="endDate" class="w-full border rounded p-2 text-sm" />
        </div>
        <div class="flex items-end">
          <button (click)="loadReport()" class="w-full px-4 py-2 bg-indigo-600 text-white rounded font-medium hover:bg-indigo-700">Apply Filters</button>
        </div>
      </div>

      <!-- Data Table -->
      <div class="bg-white rounded-lg shadow border overflow-hidden">
        <div class="p-4 border-b flex justify-between items-center bg-gray-50">
          <h2 class="font-semibold text-gray-700 uppercase text-sm tracking-wide">Report Results: {{ selectedCategory }}</h2>
          <span class="text-xs bg-indigo-100 text-indigo-800 px-2.5 py-1 rounded-full font-semibold">Live Data</span>
        </div>
        <table class="w-full text-left border-collapse text-sm">
          <thead>
            <tr class="bg-gray-100 border-b text-gray-600">
              <th class="py-3 px-4">Identifier / SKU</th>
              <th class="py-3 px-4">Item / Reference</th>
              <th class="py-3 px-4">Category / Brand</th>
              <th class="py-3 px-4">Quantity / Status</th>
              <th class="py-3 px-4">Warehouse</th>
            </tr>
          </thead>
          <tbody>
            <tr class="border-b hover:bg-gray-50">
              <td class="py-3 px-4 font-mono font-medium text-indigo-600">PERF-CHAN-001</td>
              <td class="py-3 px-4">Bleu de Chanel EDP 100ml</td>
              <td class="py-3 px-4">Finished Goods (Chanel)</td>
              <td class="py-3 px-4"><span class="px-2 py-1 bg-green-100 text-green-800 rounded font-semibold text-xs">Available: 450</span></td>
              <td class="py-3 px-4">Main Finished Goods</td>
            </tr>
            <tr class="border-b hover:bg-gray-50">
              <td class="py-3 px-4 font-mono font-medium text-indigo-600">OIL-OUDH-009</td>
              <td class="py-3 px-4">Pure Cambodian Oudh Oil (Bulk)</td>
              <td class="py-3 px-4">Raw Materials</td>
              <td class="py-3 px-4"><span class="px-2 py-1 bg-yellow-100 text-yellow-800 rounded font-semibold text-xs">Available: 25.4 L</span></td>
              <td class="py-3 px-4">Raw Material Store</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  `
})
export class ReportsCenterComponent {
  private reportsService = inject(ReportsService);
  selectedCategory = 'inventory';
  startDate = '';
  endDate = '';

  loadReport() {
    this.reportsService.getInventoryReport({}).subscribe();
  }

  exportCurrent(format: string) {
    this.reportsService.exportReport({ reportType: this.selectedCategory, format, filter: {} }).subscribe(blob => {
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${this.selectedCategory}_report.${format === 'PDF' ? 'pdf' : 'csv'}`;
      a.click();
    });
  }
}
