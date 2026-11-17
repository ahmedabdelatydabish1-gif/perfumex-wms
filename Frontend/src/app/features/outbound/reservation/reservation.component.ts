import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { MatButtonModule } from "@angular/material/button";
import { ActivatedRoute, RouterLink } from "@angular/router";
import { AllocationDto, AllocationPreviewItemDto, OutboundService } from "../services/outbound.service";

@Component({
  selector: "app-reservation",
  standalone: true,
  imports: [CommonModule, FormsModule, MatButtonModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="p-6 space-y-6">
      <div class="flex justify-between items-center">
        <div>
          <h1 class="text-2xl font-bold tracking-tight">Stock Allocation & Reservation</h1>
          <p class="text-sm text-gray-500">Preview inventory allocation strategies (FIFO/FEFO), shelf-life compliance, and override batches.</p>
        </div>
      </div>

      <div class="bg-white p-4 rounded-lg shadow-sm border space-y-4">
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label class="block text-xs font-medium text-gray-700 mb-1">Sales Order ID</label>
            <input type="text" [(ngModel)]="salesOrderId" placeholder="Enter Sales Order GUID..." class="w-full border rounded px-3 py-2 text-sm" />
          </div>
          <div>
            <label class="block text-xs font-medium text-gray-700 mb-1">Strategy</label>
            <select [(ngModel)]="strategy" class="w-full border rounded px-3 py-2 text-sm">
              <option value="FEFO">FEFO (First Expired, First Out - Perfumes)</option>
              <option value="FIFO">FIFO (First In, First Out)</option>
              <option value="FixedLocation">Fixed Location / Zone</option>
            </select>
          </div>
          <div class="flex items-end space-x-2">
            <button mat-flat-button color="primary" (click)="preview()" [disabled]="!salesOrderId">Preview Allocation</button>
            <button mat-stroked-button color="accent" (click)="allocate()" [disabled]="previews().length === 0">Confirm Allocation</button>
          </div>
        </div>
      </div>

      <div *ngIf="previews().length > 0" class="bg-white rounded-lg shadow-sm border overflow-hidden">
        <div class="p-4 border-b bg-gray-50 flex justify-between items-center">
          <h2 class="font-semibold text-sm">Allocation Preview (Eligible Batches & Shelf-Life)</h2>
          <span class="text-xs bg-slate-50 text-slate-800 px-2 py-1 rounded">Strategy: {{ strategy }}</span>
        </div>
        <table class="w-full text-left text-sm">
          <thead class="bg-gray-100 text-xs uppercase text-gray-700">
            <tr>
              <th class="p-3">SKU</th>
              <th class="p-3">Req Qty</th>
              <th class="p-3">Eligible Qty</th>
              <th class="p-3">Location</th>
              <th class="p-3">Batch Number</th>
              <th class="p-3">Remaining Shelf Life</th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let p of previews()" class="border-b hover:bg-gray-50">
              <td class="p-3 font-medium">{{ p.itemSku }}</td>
              <td class="p-3">{{ p.requestedQuantity }}</td>
              <td class="p-3 font-semibold text-green-600">{{ p.eligibleQuantity }}</td>
              <td class="p-3">{{ p.locationCode }}</td>
              <td class="p-3">{{ p.batchNumber || "N/A" }}</td>
              <td class="p-3">{{ p.remainingShelfLifeDays }} days</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div *ngIf="allocations().length > 0" class="bg-white rounded-lg shadow-sm border overflow-hidden">
        <div class="p-4 border-b bg-green-50 flex justify-between items-center">
          <h2 class="font-semibold text-sm text-green-900">Active Allocations</h2>
          <span class="text-xs text-green-800">Confirmed</span>
        </div>
        <table class="w-full text-left text-sm">
          <thead class="bg-gray-100 text-xs uppercase text-gray-700">
            <tr>
              <th class="p-3">SKU</th>
              <th class="p-3">Allocated Qty</th>
              <th class="p-3">Location</th>
              <th class="p-3">Batch Number</th>
              <th class="p-3">Status</th>
              <th class="p-3">Action</th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let a of allocations()" class="border-b hover:bg-gray-50">
              <td class="p-3 font-medium">{{ a.itemSku }}</td>
              <td class="p-3 font-semibold">{{ a.allocatedQuantity }}</td>
              <td class="p-3">{{ a.locationCode }}</td>
              <td class="p-3">{{ a.batchNumber || "N/A" }}</td>
              <td class="p-3"><span class="bg-green-100 text-green-800 px-2 py-0.5 rounded text-xs">{{ a.status }}</span></td>
              <td class="p-3">
                <button mat-button color="warn" (click)="openOverride(a.id)">Override Batch</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div *ngIf="selectedAllocationId" class="bg-amber-50 border border-amber-200 p-4 rounded-lg space-y-3">
        <h3 class="font-semibold text-sm text-amber-900">Manual Batch Override</h3>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          <input type="text" [(ngModel)]="newBatchId" placeholder="New Batch GUID..." class="border rounded px-3 py-2 text-sm" />
          <input type="text" [(ngModel)]="overrideReason" placeholder="Reason for override..." class="border rounded px-3 py-2 text-sm" />
        </div>
        <div class="flex space-x-2">
          <button mat-flat-button color="warn" (click)="confirmOverride()">Submit Override</button>
          <button mat-button (click)="selectedAllocationId = null">Cancel</button>
        </div>
      </div>
    </div>
  `,
})
export class ReservationComponent implements OnInit {
  private readonly outboundService = inject(OutboundService);
  private readonly route = inject(ActivatedRoute);

  salesOrderId = "";
  strategy = "FEFO";
  previews = signal<AllocationPreviewItemDto[]>([]);
  allocations = signal<AllocationDto[]>([]);

  selectedAllocationId: string | null = null;
  newBatchId = "";
  overrideReason = "";

  ngOnInit(): void {
    const id = this.route.snapshot.queryParamMap.get("orderId");
    if (id) {
      this.salesOrderId = id;
      this.preview();
      this.loadAllocations();
    }
  }

  preview(): void {
    if (!this.salesOrderId) return;
    this.outboundService.previewAllocation(this.salesOrderId, this.strategy).subscribe((items) => {
      this.previews.set(items);
    });
  }

  allocate(): void {
    if (!this.salesOrderId) return;
    this.outboundService.allocateOrder({ salesOrderId: this.salesOrderId, preferredStrategy: this.strategy }).subscribe((allocs) => {
      this.allocations.set(allocs);
    });
  }

  loadAllocations(): void {
    if (!this.salesOrderId) return;
    this.outboundService.getAllocationsByOrder(this.salesOrderId).subscribe((allocs) => {
      this.allocations.set(allocs);
    });
  }

  openOverride(allocationId: string): void {
    this.selectedAllocationId = allocationId;
    this.newBatchId = "";
    this.overrideReason = "";
  }

  confirmOverride(): void {
    if (!this.selectedAllocationId || !this.newBatchId || !this.overrideReason) return;
    this.outboundService.overrideBatch({
      allocationId: this.selectedAllocationId,
      newBatchId: this.newBatchId,
      reason: this.overrideReason
    }).subscribe(() => {
      this.selectedAllocationId = null;
      this.loadAllocations();
    });
  }
}
