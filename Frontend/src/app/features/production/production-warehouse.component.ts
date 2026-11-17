import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-production-warehouse',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="p-6 bg-white rounded-lg shadow-sm">
      <h2 class="text-xl font-bold mb-4">Production Warehouse Operations (إدارة مستودع الإنتاج)</h2>
      <div class="flex gap-2 border-b pb-2 mb-4">
        <button (click)="activeTab = 'issue'" [class.font-bold]="activeTab === 'issue'" class="px-4 py-1">Issue to Line</button>
        <button (click)="activeTab = 'return'" [class.font-bold]="activeTab === 'return'" class="px-4 py-1">Return from Line</button>
        <button (click)="activeTab = 'receipt'" [class.font-bold]="activeTab === 'receipt'" class="px-4 py-1">FG Receipt</button>
      </div>
      <div *ngIf="activeTab === 'issue'" class="space-y-3">
        <label class="block text-sm font-medium">Production Order Reference</label>
        <input [(ngModel)]="orderRef" class="w-full border p-2 rounded" placeholder="PO-2026-XXXX" />
        <button class="px-4 py-2 bg-slate-600 text-white rounded">Issue Stock</button>
      </div>
      <div *ngIf="activeTab === 'return'" class="space-y-3">
        <label class="block text-sm font-medium">Item Condition (Must be inspected before Available)</label>
        <select class="w-full border p-2 rounded">
          <option>Opened Unused</option>
          <option>Partial Drum</option>
          <option>Damaged Packaging</option>
        </select>
        <button class="px-4 py-2 bg-amber-600 text-white rounded">Receive to Quarantine Staging</button>
      </div>
      <div *ngIf="activeTab === 'receipt'" class="space-y-3">
        <label class="block text-sm font-medium">Finished Goods Batch & Expiry</label>
        <input class="w-full border p-2 rounded mb-2" placeholder="Batch No" />
        <button class="px-4 py-2 bg-green-600 text-white rounded">Route to QC</button>
      </div>
    </div>
  `
})
export class ProductionWarehouseComponent {
  activeTab = 'issue';
  orderRef = '';
}
