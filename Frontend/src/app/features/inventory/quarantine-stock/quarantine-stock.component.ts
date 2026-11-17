import { SlicePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { InventoryService, QuarantineItem } from '../services/inventory.service';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-quarantine-stock',
  standalone: true,
  imports: [FormsModule, MatButtonModule, RouterLink, SlicePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="p-6 space-y-6">
      <div class="flex justify-between items-center">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-red-700">Quarantine & QC Isolation</h1>
          <p class="text-sm text-gray-500">Manage non-available stock under inspection and process release approvals.</p>
        </div>
        <a routerLink="/inventory" mat-stroked-button>Back to Overview</a>
      </div>

      <div class="bg-white rounded-lg shadow-sm border overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead class="bg-red-50 border-b text-red-900">
            <tr>
              <th class="p-3">SKU / Item</th>
              <th class="p-3">Warehouse / Location</th>
              <th class="p-3">Batch</th>
              <th class="p-3 text-right">Quarantined Qty</th>
              <th class="p-3">Quarantined Since</th>
              <th class="p-3">Reason</th>
              <th class="p-3 text-center">Action</th>
            </tr>
          </thead>
          <tbody class="divide-y">
            @for (item of quarantineItems(); track item.balanceId) {
              <tr class="hover:bg-gray-50">
                <td class="p-3 font-medium">{{ item.itemSku }} <span class="text-xs text-gray-500 block">{{ item.itemName }}</span></td>
                <td class="p-3">{{ item.warehouseName }} <span class="text-xs text-gray-500 block">{{ item.locationBarcode }}</span></td>
                <td class="p-3">{{ item.batchNumber || '-' }}</td>
                <td class="p-3 text-right font-bold text-red-600">{{ item.quantity }} {{ item.uomCode }}</td>
                <td class="p-3 text-xs text-gray-500">{{ item.quarantinedAt | slice:0:10 }}</td>
                <td class="p-3 text-xs">{{ item.reason }}</td>
                <td class="p-3 text-center">
                  <button mat-stroked-button color="primary" (click)="openReleaseDialog(item)">Release to Stock</button>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="7" class="p-6 text-center text-gray-500">No quarantined stock items currently recorded.</td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      <!-- Release Dialog (In-page modal) -->
      @if (selectedItem(); as sel) {
        <div class="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div class="bg-white rounded-lg shadow-xl p-6 max-w-md w-full space-y-4">
            <h2 class="text-lg font-bold">Release Quarantined Stock</h2>
            <p class="text-xs text-gray-600">Releasing SKU: <strong>{{ sel.itemSku }}</strong> (Qty: {{ sel.quantity }})</p>
            <div>
              <label class="block text-xs font-medium text-gray-700 mb-1">Mandatory Reason *</label>
              <textarea [(ngModel)]="releaseReason" rows="3" placeholder="QC passed, laboratory certificate attached..." class="w-full border rounded p-2 text-sm"></textarea>
            </div>
            <div class="flex justify-end gap-2 pt-2">
              <button mat-stroked-button (click)="selectedItem.set(null)">Cancel</button>
              <button mat-flat-button color="primary" [disabled]="!releaseReason" (click)="submitRelease()">Submit Request</button>
            </div>
          </div>
        </div>
      }
    </div>
  `
})
export class QuarantineStockComponent implements OnInit {
  private readonly inventory = inject(InventoryService);
  readonly quarantineItems = signal<QuarantineItem[]>([]);
  readonly selectedItem = signal<QuarantineItem | null>(null);
  releaseReason = '';

  ngOnInit(): void {
    this.loadQuarantine();
  }

  loadQuarantine(): void {
    this.inventory.getQuarantineStock().subscribe({
      next: (res) => this.quarantineItems.set(res)
    });
  }

  openReleaseDialog(item: QuarantineItem): void {
    this.selectedItem.set(item);
    this.releaseReason = '';
  }

  submitRelease(): void {
    const item = this.selectedItem();
    if (!item) return;

    // Send request for status change
    this.inventory.requestStatusChange({
      stockBalanceId: item.balanceId,
      toStockStatusId: '00000000-0000-0000-0000-000000000001',
      quantity: item.quantity,
      reason: this.releaseReason
    }).subscribe({
      next: () => {
        this.selectedItem.set(null);
        this.loadQuarantine();
      }
    });
  }
}
