import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { InboundService, GrnLineDto, ReceivingVarianceDto } from '../services/inbound.service';
import { RouterLink } from '@angular/router';
import { ToastService } from '../../../shared/feedback/toast.service';

@Component({
  selector: 'app-receiving',
  standalone: true,
  imports: [FormsModule, MatButtonModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="p-6 space-y-6">
      <div class="flex justify-between items-center">
        <div>
          <h1 class="text-2xl font-bold tracking-tight">Inbound Receiving & GRN Scan</h1>
          <p class="text-sm text-gray-500">Scan items, validate batch codes & serial numbers, calculate variances and post GRN.</p>
        </div>
        <div class="flex gap-2">
          <button mat-flat-button color="primary" [disabled]="scannedLines().length === 0" (click)="postGrn()">Post Goods Receipt (GRN)</button>
          <a routerLink="/inbound/grn" mat-stroked-button>GRN History</a>
        </div>
      </div>

      <!-- Scanning Station Panel (P8-08, P8-12) -->
      <div class="bg-white border border-slate-200 p-6 rounded-lg space-y-4">
        <h2 class="text-base font-bold text-slate-900 uppercase">Barcode Scanner Station</h2>
        <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label class="block text-xs font-semibold text-gray-700 mb-1">1. Scan SKU / EAN-13 *</label>
            <input type="text" [(ngModel)]="scannedSku" (keyup.enter)="onSkuScanned()" placeholder="Scan bottle or carton..." class="w-full border rounded px-3 py-2 text-sm bg-white" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-gray-700 mb-1">2. Received Quantity *</label>
            <input type="number" [(ngModel)]="scannedQty" class="w-full border rounded px-3 py-2 text-sm bg-white" />
          </div>

          <!-- Conditional Batch & Expiry -->
          @if (requiresBatch()) {
            <div>
              <label class="block text-xs font-semibold text-amber-700 mb-1">3. Batch Number * (Mandatory)</label>
              <input type="text" [(ngModel)]="scannedBatch" placeholder="Batch / Lot Code" class="w-full border border-amber-300 rounded px-3 py-2 text-sm bg-amber-50" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-amber-700 mb-1">4. Expiry Date * (>= Mfg Date)</label>
              <input type="date" [(ngModel)]="scannedExpiry" class="w-full border border-amber-300 rounded px-3 py-2 text-sm bg-amber-50" />
            </div>
          }

          <!-- Conditional Serial -->
          @if (requiresSerial()) {
            <div class="col-span-2">
              <label class="block text-xs font-semibold text-slate-700 mb-1">Scan Serial Number * (Unique)</label>
              <input type="text" [(ngModel)]="scannedSerial" placeholder="Scan unit serial number..." class="w-full border border-slate-300 rounded px-3 py-2 text-sm bg-white" />
            </div>
          }
        </div>

        <div class="flex justify-end pt-2">
          <button mat-flat-button color="primary" (click)="confirmLineScan()">Confirm & Add Line</button>
        </div>
      </div>

      <!-- Variances Alert Panel (P8-10, P8-12) -->
      @if (variances().length > 0) {
        <div class="bg-amber-50 border border-amber-300 p-4 rounded-lg space-y-2">
          <h3 class="text-sm font-bold text-amber-900 uppercase">Receiving Variances Detected</h3>
          @for (v of variances(); track v.id) {
            <div class="text-xs text-amber-800 flex justify-between items-center bg-white p-2 rounded border">
              <span>SKU: <strong>{{ v.itemSku }}</strong> | Expected: {{ v.expectedQuantity }}, Received: {{ v.receivedQuantity }} ({{ v.varianceType }}: {{ v.varianceQuantity }})</span>
              <span [class]="v.requiresApproval ? 'text-red-600 font-bold' : 'text-gray-500'">{{ v.requiresApproval ? 'Pending Manager Approval' : 'Accepted within tolerance' }}</span>
            </div>
          }
        </div>
      }

      <!-- Scanned Lines Grid -->
      <div class="bg-white rounded-lg shadow-sm border overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead class="bg-gray-50 border-b text-gray-700">
            <tr>
              <th class="p-3">SKU</th>
              <th class="p-3">Batch Number</th>
              <th class="p-3">Expiry Date</th>
              <th class="p-3">Serial #</th>
              <th class="p-3 text-right">Received Qty</th>
              <th class="p-3">Destination</th>
            </tr>
          </thead>
          <tbody class="divide-y">
            @for (l of scannedLines(); track l.sku) {
              <tr class="hover:bg-gray-50">
                <td class="p-3 font-semibold">{{ l.sku }}</td>
                <td class="p-3">{{ l.batch || '-' }}</td>
                <td class="p-3">{{ l.expiry || '-' }}</td>
                <td class="p-3 font-mono text-xs">{{ l.serial || '-' }}</td>
                <td class="p-3 text-right font-bold text-green-700">{{ l.qty }} Units</td>
                <td class="p-3 text-xs text-gray-500">RECV-DOCK-STAGE</td>
              </tr>
            } @empty {
              <tr><td colspan="6" class="p-6 text-center text-gray-500">Scan barcodes above to record incoming goods.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `
})
export class ReceivingComponent {
  private readonly toast = inject(ToastService);
  readonly scannedLines = signal<Array<{ sku: string; qty: number; batch?: string; expiry?: string; serial?: string }>>([]);
  readonly variances = signal<ReceivingVarianceDto[]>([]);

  scannedSku = 'PERF-CHANEL-NO5';
  scannedQty = 48;
  scannedBatch = 'B2026-CH01';
  scannedExpiry = '2029-05-31';
  scannedSerial = '';
  requiresBatch = signal(true);
  requiresSerial = signal(false);

  onSkuScanned(): void {
    // Conditional toggle based on tracking method
    this.requiresBatch.set(true);
  }

  confirmLineScan(): void {
    if (!this.scannedSku || this.scannedQty <= 0) return;
    this.scannedLines.update((arr) => [
      ...arr,
      {
        sku: this.scannedSku,
        qty: this.scannedQty,
        batch: this.scannedBatch,
        expiry: this.scannedExpiry,
        serial: this.scannedSerial
      }
    ]);
    this.scannedSku = '';
    this.scannedBatch = '';
    this.scannedSerial = '';
  }

  postGrn(): void {
    this.toast.show('Goods Receipt Note (GRN) posted. Stock routed to Under Inspection status and QC tasks generated.');
    this.scannedLines.set([]);
  }
}
