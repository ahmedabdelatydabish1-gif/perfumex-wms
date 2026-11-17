import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { MatButtonModule } from "@angular/material/button";
import { OutboundService, PickingLineDto, PickingTaskDto } from "../services/outbound.service";

@Component({
  selector: "app-picking",
  standalone: true,
  imports: [CommonModule, FormsModule, MatButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="p-6 space-y-6">
      <div class="flex justify-between items-center">
        <div>
          <h1 class="text-2xl font-bold tracking-tight">Order Picking Execution</h1>
          <p class="text-sm text-gray-500">Pick by scan (location -> item/tote), short pick handling, and zone/cluster verification.</p>
        </div>
      </div>

      <div class="bg-white p-4 rounded-lg shadow-sm border flex items-end space-x-4">
        <div>
          <label class="block text-xs font-medium text-gray-700 mb-1">Active Picking Task ID</label>
          <input type="text" [(ngModel)]="taskId" placeholder="Task GUID..." class="border rounded px-3 py-2 text-sm w-80" />
        </div>
        <button mat-flat-button color="primary" (click)="loadTask()">Load Task</button>
      </div>

      <div *ngIf="currentTask()" class="bg-white rounded-lg shadow-sm border p-5 space-y-4">
        <div class="flex justify-between items-center border-b pb-3">
          <div>
            <h2 class="font-bold text-lg">Task: {{ currentTask()?.taskNumber }}</h2>
            <span class="text-xs text-gray-500">Method: {{ currentTask()?.pickingMethod }} | Status: {{ currentTask()?.status }}</span>
          </div>
          <div class="text-right">
            <span class="text-xs text-gray-500">Total Picked / Requested</span>
            <p class="font-bold text-green-700">{{ currentTask()?.totalPickedQuantity }} / {{ currentTask()?.totalRequestedQuantity }}</p>
          </div>
        </div>

        <div class="bg-blue-50 border border-blue-200 p-4 rounded-lg space-y-3">
          <h3 class="font-semibold text-sm text-blue-900">Scan Verification Station</h3>
          <div class="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div>
              <label class="block text-xs text-gray-600 mb-1">Scan Location Barcode</label>
              <input type="text" [(ngModel)]="scanLocationBarcode" placeholder="LOC-..." class="w-full border rounded px-3 py-2 text-sm" />
            </div>
            <div>
              <label class="block text-xs text-gray-600 mb-1">Scan Item / SKU Barcode</label>
              <input type="text" [(ngModel)]="scanItemBarcode" placeholder="Item SKU or Barcode..." class="w-full border rounded px-3 py-2 text-sm" />
            </div>
            <div>
              <label class="block text-xs text-gray-600 mb-1">Quantity</label>
              <input type="number" [(ngModel)]="scanQty" class="w-full border rounded px-3 py-2 text-sm" />
            </div>
            <div class="flex items-end">
              <button mat-flat-button color="primary" class="w-full" (click)="submitScan()">Confirm Pick</button>
            </div>
          </div>
        </div>

        <table class="w-full text-left text-sm">
          <thead class="bg-gray-100 text-xs uppercase text-gray-700">
            <tr>
              <th class="p-3">Seq</th>
              <th class="p-3">Location</th>
              <th class="p-3">SKU</th>
              <th class="p-3">Item Name</th>
              <th class="p-3">Batch</th>
              <th class="p-3">Tote</th>
              <th class="p-3">Req</th>
              <th class="p-3">Picked</th>
              <th class="p-3">Status</th>
              <th class="p-3">Action</th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let l of currentTask()?.lines" class="border-b hover:bg-gray-50" [ngClass]="{'bg-green-50': l.status === 'Picked'}">
              <td class="p-3 font-semibold">{{ l.sequenceNumber }}</td>
              <td class="p-3 font-mono font-medium">{{ l.fromLocationCode }}</td>
              <td class="p-3">{{ l.itemSku }}</td>
              <td class="p-3">{{ l.itemName }}</td>
              <td class="p-3">{{ l.batchNumber || 'N/A' }}</td>
              <td class="p-3 font-mono text-xs">{{ l.toteBarcode || '-' }}</td>
              <td class="p-3">{{ l.requestedQuantity }}</td>
              <td class="p-3 font-bold">{{ l.pickedQuantity }}</td>
              <td class="p-3">
                <span class="px-2 py-0.5 rounded text-xs" [ngClass]="l.status === 'Picked' ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'">
                  {{ l.status }}
                </span>
              </td>
              <td class="p-3">
                <button *ngIf="l.status !== 'Picked'" mat-button color="warn" (click)="openShortPick(l)">Short Pick</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div *ngIf="shortPickLine" class="bg-red-50 border border-red-200 p-4 rounded-lg space-y-3">
        <h3 class="font-semibold text-sm text-red-900">Short Pick Exception - {{ shortPickLine.itemSku }}</h3>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label class="block text-xs text-gray-700 mb-1">Actually Picked Quantity</label>
            <input type="number" [(ngModel)]="shortPickQty" class="w-full border rounded px-3 py-2 text-sm" />
          </div>
          <div>
            <label class="block text-xs text-gray-700 mb-1">Reason</label>
            <select [(ngModel)]="shortPickReason" class="w-full border rounded px-3 py-2 text-sm">
              <option value="DamagedStock">Damaged Stock in Bin</option>
              <option value="InventoryDiscrepancy">Inventory Discrepancy (Missing)</option>
              <option value="ExpiredBatch">Expired Batch Found</option>
              <option value="LocationBlocked">Location Physically Blocked</option>
            </select>
          </div>
        </div>
        <div class="flex space-x-2">
          <button mat-flat-button color="warn" (click)="confirmShortPick()">Log Short Pick & Find Alternate</button>
          <button mat-button (click)="shortPickLine = null">Cancel</button>
        </div>
      </div>
    </div>
  `,
})
export class PickingComponent implements OnInit {
  private readonly outboundService = inject(OutboundService);

  taskId = "";
  currentTask = signal<PickingTaskDto | null>(null);

  scanLocationBarcode = "";
  scanItemBarcode = "";
  scanQty = 1;

  shortPickLine: PickingLineDto | null = null;
  shortPickQty = 0;
  shortPickReason = "InventoryDiscrepancy";

  ngOnInit(): void {}

  loadTask(): void {
    if (!this.taskId) return;
    this.outboundService.getPickingTaskById(this.taskId).subscribe((t) => {
      this.currentTask.set(t);
    });
  }

  submitScan(): void {
    const task = this.currentTask();
    if (!task) return;

    const line = task.lines.find((l) => l.status !== "Picked");
    if (!line) return;

    this.outboundService.recordScanPick({
      pickingTaskId: task.id,
      pickingLineId: line.id,
      scannedLocationBarcode: this.scanLocationBarcode,
      scannedItemBarcode: this.scanItemBarcode,
      quantity: Number(this.scanQty)
    }).subscribe(() => {
      this.loadTask();
      this.scanLocationBarcode = "";
      this.scanItemBarcode = "";
    });
  }

  openShortPick(line: PickingLineDto): void {
    this.shortPickLine = line;
    this.shortPickQty = 0;
  }

  confirmShortPick(): void {
    const task = this.currentTask();
    if (!task || !this.shortPickLine) return;

    this.outboundService.recordShortPick({
      pickingTaskId: task.id,
      pickingLineId: this.shortPickLine.id,
      pickedQuantity: Number(this.shortPickQty),
      reason: this.shortPickReason
    }).subscribe(() => {
      this.shortPickLine = null;
      this.loadTask();
    });
  }
}
