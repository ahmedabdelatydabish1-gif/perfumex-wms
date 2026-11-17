import { SlicePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { InventoryService, StockLedgerItem } from '../services/inventory.service';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-stock-ledger',
  standalone: true,
  imports: [FormsModule, MatButtonModule, RouterLink, SlicePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="p-6 space-y-6">
      <div class="flex justify-between items-center">
        <div>
          <h1 class="text-2xl font-bold tracking-tight">Stock Ledger (Append-Only)</h1>
          <p class="text-sm text-gray-500">Immutable audit log of all quantity movements, before/after balances, and reversals.</p>
        </div>
        <a routerLink="/inventory" mat-stroked-button>Back to Overview</a>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-4 gap-4 bg-white p-4 rounded-lg shadow-sm border">
        <div>
          <label class="block text-xs font-medium text-gray-700 mb-1">SKU Search</label>
          <input type="text" [(ngModel)]="sku" (keyup.enter)="loadLedger()" placeholder="SKU..." class="w-full border rounded px-3 py-2 text-sm" />
        </div>
        <div>
          <label class="block text-xs font-medium text-gray-700 mb-1">Transaction Type</label>
          <select [(ngModel)]="txType" (change)="loadLedger()" class="w-full border rounded px-3 py-2 text-sm">
            <option value="">All Types</option>
            <option value="Receipt">Receipt</option>
            <option value="Issue">Issue</option>
            <option value="Transfer">Transfer</option>
            <option value="Relocation">Relocation</option>
            <option value="Adjustment">Adjustment</option>
            <option value="StatusChange">Status Change</option>
          </select>
        </div>
        <div>
          <label class="block text-xs font-medium text-gray-700 mb-1">Document Reference</label>
          <input type="text" [(ngModel)]="docRef" (keyup.enter)="loadLedger()" placeholder="PO, GRN, Order #..." class="w-full border rounded px-3 py-2 text-sm" />
        </div>
        <div class="flex items-end">
          <button mat-flat-button color="primary" class="w-full" (click)="loadLedger()">Apply Filter</button>
        </div>
      </div>

      <div class="bg-white rounded-lg shadow-sm border overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead class="bg-gray-50 border-b text-gray-700">
            <tr>
              <th class="p-3">Timestamp / User</th>
              <th class="p-3">Type / Ref</th>
              <th class="p-3">SKU & Item</th>
              <th class="p-3">Location</th>
              <th class="p-3">Batch / Serial</th>
              <th class="p-3 text-right">Delta</th>
              <th class="p-3 text-right">Before</th>
              <th class="p-3 text-right">After</th>
              <th class="p-3">Reason</th>
            </tr>
          </thead>
          <tbody class="divide-y">
            @for (entry of ledgerEntries(); track entry.id) {
              <tr [class]="entry.isReversal ? 'bg-orange-50 hover:bg-orange-100' : 'hover:bg-gray-50'">
                <td class="p-3">
                  <span class="font-medium block">{{ entry.timestamp | slice:0:19 }}</span>
                  <span class="text-xs text-gray-500">{{ entry.userId || 'System' }}</span>
                </td>
                <td class="p-3">
                  <span class="font-semibold block">{{ entry.transactionType }}</span>
                  <span class="text-xs text-slate-600">{{ entry.documentRef || entry.transactionNumber }}</span>
                </td>
                <td class="p-3 font-medium">{{ entry.itemSku }} <span class="text-xs text-gray-500 block">{{ entry.itemName }}</span></td>
                <td class="p-3">{{ entry.warehouseName }} <span class="text-xs text-gray-500 block">{{ entry.locationBarcode }}</span></td>
                <td class="p-3">{{ entry.batchNumber || entry.serialNumber || '-' }}</td>
                <td class="p-3 text-right font-bold" [class]="entry.quantityDelta > 0 ? 'text-green-600' : 'text-red-600'">
                  {{ entry.quantityDelta > 0 ? '+' : '' }}{{ entry.quantityDelta }} {{ entry.uomCode }}
                </td>
                <td class="p-3 text-right text-gray-500">{{ entry.balanceBefore }}</td>
                <td class="p-3 text-right font-semibold">{{ entry.balanceAfter }}</td>
                <td class="p-3 text-xs text-gray-600">{{ entry.reason || '-' }}</td>
              </tr>
            } @empty {
              <tr>
                <td colspan="9" class="p-6 text-center text-gray-500">No stock ledger entries found.</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `
})
export class StockLedgerComponent implements OnInit {
  private readonly inventory = inject(InventoryService);
  readonly ledgerEntries = signal<StockLedgerItem[]>([]);

  sku = '';
  txType = '';
  docRef = '';

  ngOnInit(): void {
    this.loadLedger();
  }

  loadLedger(): void {
    this.inventory.getStockLedger({
      sku: this.sku,
      transactionType: this.txType,
      documentRef: this.docRef,
      page: 1,
      pageSize: 50
    }).subscribe({
      next: (res) => this.ledgerEntries.set(res.items)
    });
  }
}
