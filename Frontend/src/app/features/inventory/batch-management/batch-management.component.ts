import { SlicePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { InventoryService, BatchItem, BatchTraceability } from '../services/inventory.service';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-batch-management',
  standalone: true,
  imports: [FormsModule, MatButtonModule, RouterLink, SlicePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="p-6 space-y-6">
      <div class="flex justify-between items-center">
        <div>
          <h1 class="text-2xl font-bold tracking-tight">Batch & Lot Management</h1>
          <p class="text-sm text-gray-500">Batch traceability, QC validation and expiry date monitoring.</p>
        </div>
        <div class="flex gap-2">
          <a routerLink="/inventory/brand-rules" mat-stroked-button>Brand Batch Rules</a>
          <a routerLink="/inventory/expiry" mat-stroked-button>Expiry Dashboard</a>
        </div>
      </div>

      <div class="bg-white rounded-lg shadow-sm border overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead class="bg-gray-50 border-b text-gray-700">
            <tr>
              <th class="p-3">Batch Number</th>
              <th class="p-3">Item / SKU</th>
              <th class="p-3">Brand</th>
              <th class="p-3">Mfg Date</th>
              <th class="p-3">Expiry Date</th>
              <th class="p-3">QC Status</th>
              <th class="p-3">Status</th>
              <th class="p-3 text-center">Traceability</th>
            </tr>
          </thead>
          <tbody class="divide-y">
            @for (b of batches(); track b.id) {
              <tr class="hover:bg-gray-50">
                <td class="p-3 font-semibold">{{ b.number }}</td>
                <td class="p-3">{{ b.itemSku }} <span class="text-xs text-gray-500 block">{{ b.itemName }}</span></td>
                <td class="p-3">{{ b.brandName || '-' }}</td>
                <td class="p-3">{{ b.manufacturingDate ? (b.manufacturingDate | slice:0:10) : '-' }}</td>
                <td class="p-3" [class.text-red-600]="b.isExpired">{{ b.expiryDate ? (b.expiryDate | slice:0:10) : '-' }}</td>
                <td class="p-3">
                  <span class="px-2 py-0.5 rounded text-xs font-medium bg-slate-50 text-slate-800">{{ b.qcStatus }}</span>
                </td>
                <td class="p-3">
                  <span [class]="'px-2 py-0.5 rounded text-xs font-medium ' + (b.status === 'Active' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800')">{{ b.status }}</span>
                </td>
                <td class="p-3 text-center">
                  <button mat-stroked-button (click)="viewTraceability(b.id)">Trace</button>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      <!-- Traceability Modal (P7-25) -->
      @if (traceability(); as tr) {
        <div class="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div class="bg-white rounded-lg shadow-xl p-6 max-w-2xl w-full space-y-4 max-h-[85vh] overflow-y-auto">
            <div class="flex justify-between items-center border-b pb-2">
              <h2 class="text-lg font-bold">Traceability Tree: Batch {{ tr.batch.number }}</h2>
              <button (click)="traceability.set(null)" class="text-gray-500 hover:text-black">✕</button>
            </div>
            <div class="grid grid-cols-3 gap-2 bg-gray-50 p-3 rounded text-sm text-center">
              <div>Received: <strong class="text-green-700">{{ tr.totalReceived }}</strong></div>
              <div>On Hand: <strong class="text-slate-700">{{ tr.totalOnHand }}</strong></div>
              <div>Dispatched: <strong class="text-slate-700">{{ tr.totalDispatched }}</strong></div>
            </div>
            <div class="space-y-2">
              <h3 class="text-xs font-semibold text-gray-500 uppercase">Movement History</h3>
              @for (node of tr.traceabilityTimeline; track node.timestamp) {
                <div class="border-l-2 border-slate-500 pl-3 py-1 text-xs">
                  <div class="font-bold text-gray-800">{{ node.stage }} — {{ node.timestamp | slice:0:19 }}</div>
                  <div class="text-gray-600">{{ node.location }} | Qty: {{ node.quantity }} | Ref: {{ node.documentRef || 'N/A' }}</div>
                  <div class="text-gray-400">By: {{ node.userId || 'System' }}</div>
                </div>
              }
            </div>
          </div>
        </div>
      }
    </div>
  `
})
export class BatchManagementComponent implements OnInit {
  private readonly inventory = inject(InventoryService);
  readonly batches = signal<BatchItem[]>([]);
  readonly traceability = signal<BatchTraceability | null>(null);

  ngOnInit(): void {
    this.inventory.getBatches({ page: 1, pageSize: 50 }).subscribe({
      next: (res) => this.batches.set(res.items)
    });
  }

  viewTraceability(batchId: string): void {
    this.inventory.getBatchTraceability(batchId).subscribe({
      next: (res) => this.traceability.set(res)
    });
  }
}
