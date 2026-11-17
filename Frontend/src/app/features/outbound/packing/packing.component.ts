import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { MatButtonModule } from "@angular/material/button";
import { OutboundService, PackingOrderDto } from "../services/outbound.service";

@Component({
  selector: "app-packing",
  standalone: true,
  imports: [CommonModule, FormsModule, MatButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="p-6 space-y-6">
      <div class="flex justify-between items-center">
        <div>
          <h1 class="text-2xl font-bold tracking-tight">Packing Station Execution</h1>
          <p class="text-sm text-gray-500">Scan picked items, match quantities, suggest package types, verify weight tolerance, and generate labels.</p>
        </div>
      </div>

      <div class="bg-white p-4 rounded-lg shadow-sm border flex items-end space-x-4">
        <div>
          <label class="block text-xs font-medium text-gray-700 mb-1">Sales Order ID</label>
          <input type="text" [(ngModel)]="salesOrderId" placeholder="Sales Order GUID..." class="border rounded px-3 py-2 text-sm w-80" />
        </div>
        <button mat-flat-button color="primary" (click)="loadPackingOrder()">Open Packing Station</button>
      </div>

      <div *ngIf="packingOrder()" class="space-y-6">
        <div class="bg-white p-5 rounded-lg shadow-sm border flex justify-between items-center">
          <div>
            <h2 class="font-bold text-lg">Packing Order: {{ packingOrder()?.packingOrderNumber }}</h2>
            <p class="text-xs text-gray-500">Order: {{ packingOrder()?.salesOrderNumber }} | Status: {{ packingOrder()?.status }}</p>
          </div>
          <div class="flex space-x-2">
            <button mat-stroked-button color="primary" (click)="addPackage()">+ New Carton/Box</button>
            <button mat-flat-button color="accent" (click)="completePacking()">Complete Packing</button>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div *ngFor="let pkg of packingOrder()?.packages" class="bg-white p-4 rounded-lg shadow-sm border space-y-3">
            <div class="flex justify-between items-center border-b pb-2">
              <div>
                <span class="font-mono font-bold text-sm text-indigo-700">{{ pkg.packageBarcode }}</span>
                <span class="text-xs text-gray-500 block">Status: {{ pkg.status }}</span>
              </div>
              <span class="text-xs bg-gray-100 px-2 py-1 rounded">Gross: {{ pkg.grossWeight }} kg</span>
            </div>

            <div *ngIf="pkg.status === 'Open'" class="bg-gray-50 p-3 rounded space-y-2">
              <label class="block text-xs font-medium text-gray-700">Scan Item into Box</label>
              <div class="flex space-x-2">
                <input type="text" [(ngModel)]="itemBarcodes[pkg.id]" placeholder="Item Barcode / SKU..." class="border rounded px-2 py-1 text-xs flex-1" />
                <input type="number" [(ngModel)]="itemQtys[pkg.id]" placeholder="Qty" class="border rounded px-2 py-1 text-xs w-16" />
                <button mat-flat-button color="primary" class="text-xs" (click)="packItem(pkg.id)">Pack</button>
              </div>
            </div>

            <table class="w-full text-left text-xs">
              <thead class="bg-gray-100 text-gray-600">
                <tr>
                  <th class="p-2">Item</th>
                  <th class="p-2">Batch</th>
                  <th class="p-2">Qty</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let c of pkg.contents" class="border-b">
                  <td class="p-2 font-medium">{{ c.itemSku }}</td>
                  <td class="p-2">{{ c.batchNumber || 'N/A' }}</td>
                  <td class="p-2 font-bold">{{ c.quantity }}</td>
                </tr>
              </tbody>
            </table>

            <div *ngIf="pkg.status === 'Open'" class="flex items-center space-x-2 pt-2 border-t">
              <input type="number" [(ngModel)]="weights[pkg.id]" placeholder="Actual Weight (kg)" class="border rounded px-2 py-1 text-xs w-36" />
              <button mat-flat-button color="accent" (click)="sealPackage(pkg.id)">Seal & Verify Weight</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class PackingComponent implements OnInit {
  private readonly outboundService = inject(OutboundService);

  salesOrderId = "";
  packingOrder = signal<PackingOrderDto | null>(null);

  itemBarcodes: Record<string, string> = {};
  itemQtys: Record<string, number> = {};
  weights: Record<string, number> = {};

  ngOnInit(): void {}

  loadPackingOrder(): void {
    if (!this.salesOrderId) return;
    this.outboundService.getOrCreatePackingOrder(this.salesOrderId).subscribe((po) => {
      this.packingOrder.set(po);
    });
  }

  addPackage(): void {
    const po = this.packingOrder();
    if (!po) return;
    this.outboundService.createPackage({ packingOrderId: po.id, estimatedWeight: 5.0 }).subscribe(() => {
      this.loadPackingOrder();
    });
  }

  packItem(packageId: string): void {
    const barcode = this.itemBarcodes[packageId];
    const qty = this.itemQtys[packageId] || 1;
    if (!barcode) return;

    this.outboundService.packItem({ packageId, scannedBarcode: barcode, quantity: qty }).subscribe(() => {
      this.itemBarcodes[packageId] = "";
      this.loadPackingOrder();
    });
  }

  sealPackage(packageId: string): void {
    const w = this.weights[packageId] || 5.0;
    this.outboundService.sealPackage({ packageId, actualWeight: w }).subscribe(() => {
      this.loadPackingOrder();
    });
  }

  completePacking(): void {
    const po = this.packingOrder();
    if (!po) return;
    this.outboundService.completePackingOrder(po.id).subscribe(() => {
      this.loadPackingOrder();
    });
  }
}
