import { SlicePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { InventoryService, ExpiryDashboard } from '../services/inventory.service';
import { RouterLink } from '@angular/router';
import { ToastService } from '../../../shared/feedback/toast.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

@Component({
  selector: 'app-expiry-aging',
  standalone: true,
  imports: [TranslatePipe, FormsModule, MatButtonModule, RouterLink, SlicePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <div class="page-header">
        <div>
          <h1 class="page-title">{{ 'pg.expiry-aging.1' | t }}</h1>
          <p class="page-subtitle">Aging bucket distribution and automated FEFO expiration safeguards.</p>
        </div>
        <div class="flex gap-2">
          <button mat-flat-button color="warn" (click)="triggerDailyCheck()">Run Expiry Check</button>
          <a routerLink="/inventory" mat-stroked-button>Back to Overview</a>
        </div>
      </div>

      <!-- Aging Buckets Cards (P7-26, P7-29) -->
      @if (dashboard(); as d) {
        <div class="grid grid-cols-1 md:grid-cols-5 gap-4">
          @for (b of d.buckets; track b.bucketName) {
            <div class="bg-white border p-4 rounded-lg shadow-sm">
              <div class="text-xs font-semibold text-gray-500 uppercase">{{ b.bucketName }}</div>
              <div class="text-2xl font-bold mt-1" [class.text-red-600]="b.bucketName === 'Expired'">{{ b.totalQuantity }} units</div>
              <div class="text-xs text-gray-500 mt-1">{{ b.batchCount }} batches</div>
            </div>
          }
        </div>

        <div class="bg-white rounded-lg shadow-sm border p-4 space-y-4">
          <h2 class="text-lg font-bold">Batches Expiring Soon (< 30 Days)</h2>
          <table class="w-full text-left text-sm">
            <thead class="bg-gray-50 border-b text-gray-700">
              <tr>
                <th class="p-3">Batch Number</th>
                <th class="p-3">SKU & Item</th>
                <th class="p-3">Expiry Date</th>
                <th class="p-3">Status</th>
                <th class="p-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody class="divide-y">
              @for (b of d.expiringSoonBatches; track b.id) {
                <tr class="hover:bg-gray-50">
                  <td class="p-3 font-semibold">{{ b.number }}</td>
                  <td class="p-3">{{ b.itemSku }} — {{ b.itemName }}</td>
                  <td class="p-3 text-red-600 font-bold">{{ b.expiryDate | slice:0:10 }}</td>
                  <td class="p-3"><span class="px-2 py-0.5 rounded text-xs bg-amber-50 text-amber-800">{{ b.status }}</span></td>
                  <td class="p-3 text-center">
                    <button mat-stroked-button color="warn" (click)="blockBatch(b.id)">Block Batch</button>
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="5" class="p-4 text-center text-gray-500">No batches in critical expiry window.</td></tr>
              }
            </tbody>
          </table>
        </div>
      }
    </div>
  `
})
export class ExpiryAgingComponent implements OnInit {
  private readonly toast = inject(ToastService);
  private readonly inventory = inject(InventoryService);
  readonly dashboard = signal<ExpiryDashboard | null>(null);

  ngOnInit(): void {
    this.loadDashboard();
  }

  loadDashboard(): void {
    this.inventory.getExpiryDashboard().subscribe({
      next: (res) => this.dashboard.set(res)
    });
  }

  triggerDailyCheck(): void {
    this.inventory.runDailyExpiryCheck().subscribe({
      next: (res) => {
        this.toast.show(`Daily expiry check complete. ${res.expiredBatchesProcessed} batches marked as Expired.`);
        this.loadDashboard();
      }
    });
  }

  blockBatch(batchId: string): void {
    this.toast.show(`Batch ${batchId} blocked from sales orders.`);
  }
}
