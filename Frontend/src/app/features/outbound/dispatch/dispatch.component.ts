import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { MatButtonModule } from "@angular/material/button";
import { OutboundService, ShipmentDto } from "../services/outbound.service";

@Component({
  selector: "app-dispatch",
  standalone: true,
  imports: [CommonModule, FormsModule, MatButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="p-6 space-y-6">
      <div class="flex justify-between items-center">
        <div>
          <h1 class="text-2xl font-bold tracking-tight">Dispatch, Shipping & Loading</h1>
          <p class="text-sm text-gray-500">Carrier selection, vehicle/driver assignment, package loading scan verification, and proof of delivery.</p>
        </div>
      </div>

      <div class="bg-white p-4 rounded-lg shadow-sm border flex items-end space-x-4">
        <div>
          <label class="block text-xs font-medium text-gray-700 mb-1">Warehouse ID</label>
          <input type="text" [(ngModel)]="warehouseId" placeholder="Warehouse GUID..." class="border rounded px-3 py-2 text-sm w-80" />
        </div>
        <button mat-flat-button color="primary" (click)="loadShipments()">Load Shipments</button>
      </div>

      <div class="bg-white rounded-lg shadow-sm border overflow-hidden">
        <table class="w-full text-left text-sm">
          <thead class="bg-gray-100 text-xs text-gray-700 uppercase">
            <tr>
              <th class="p-3">Shipment #</th>
              <th class="p-3">Sales Order</th>
              <th class="p-3">Carrier</th>
              <th class="p-3">Status</th>
              <th class="p-3">Packages</th>
              <th class="p-3">Action</th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let s of shipments()" class="border-b hover:bg-gray-50">
              <td class="p-3 font-semibold">{{ s.shipmentNumber }}</td>
              <td class="p-3">{{ s.salesOrderNumber }}</td>
              <td class="p-3">{{ s.carrier || 'Standard' }}</td>
              <td class="p-3">
                <span class="px-2 py-0.5 rounded text-xs" [ngClass]="s.status === 'Shipped' ? 'bg-slate-50 text-slate-800' : 'bg-gray-100 text-gray-800'">
                  {{ s.status }}
                </span>
              </td>
              <td class="p-3">{{ s.totalPackages }} pkgs ({{ s.totalWeight }} kg)</td>
              <td class="p-3 space-x-2">
                <button *ngIf="s.status === 'Ready'" mat-flat-button color="accent" (click)="openDispatch(s)">Dispatch Vehicle</button>
                <button *ngIf="s.status === 'Shipped'" mat-stroked-button (click)="openPod(s)">Confirm Delivery (POD)</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div *ngIf="selectedShipment" class="bg-white border border-slate-200 p-5 rounded-lg space-y-4">
        <h3 class="font-bold text-sm text-slate-900">Dispatch Shipment: {{ selectedShipment.shipmentNumber }}</h3>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label class="block text-xs text-gray-700 mb-1">Vehicle Plate Number</label>
            <input type="text" [(ngModel)]="vehicleNumber" placeholder="e.g. TRK-9876" class="w-full border rounded px-3 py-2 text-sm" />
          </div>
          <div>
            <label class="block text-xs text-gray-700 mb-1">Driver Name</label>
            <input type="text" [(ngModel)]="driverName" placeholder="Driver Full Name" class="w-full border rounded px-3 py-2 text-sm" />
          </div>
          <div>
            <label class="block text-xs text-gray-700 mb-1">Seal Number</label>
            <input type="text" [(ngModel)]="sealNumber" placeholder="SEAL-..." class="w-full border rounded px-3 py-2 text-sm" />
          </div>
        </div>
        <div class="flex space-x-2">
          <button mat-flat-button color="primary" (click)="confirmDispatch()">Post Outbound Dispatch</button>
          <button mat-button (click)="selectedShipment = null">Cancel</button>
        </div>
      </div>

      <div *ngIf="podShipment" class="bg-green-50 border border-green-200 p-5 rounded-lg space-y-4">
        <h3 class="font-bold text-sm text-green-900">Proof of Delivery (POD) - {{ podShipment.shipmentNumber }}</h3>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label class="block text-xs text-gray-700 mb-1">Received By (Name / Signature)</label>
            <input type="text" [(ngModel)]="receivedBy" placeholder="Customer Receiver Name" class="w-full border rounded px-3 py-2 text-sm" />
          </div>
          <div>
            <label class="block text-xs text-gray-700 mb-1">Notes / Proof Reference</label>
            <input type="text" [(ngModel)]="podNotes" placeholder="POD notes..." class="w-full border rounded px-3 py-2 text-sm" />
          </div>
        </div>
        <div class="flex space-x-2">
          <button mat-flat-button color="accent" (click)="confirmPod()">Confirm Delivery</button>
          <button mat-button (click)="podShipment = null">Cancel</button>
        </div>
      </div>
    </div>
  `,
})
export class DispatchComponent implements OnInit {
  private readonly outboundService = inject(OutboundService);

  warehouseId = "";
  shipments = signal<ShipmentDto[]>([]);

  selectedShipment: ShipmentDto | null = null;
  vehicleNumber = "";
  driverName = "";
  sealNumber = "";

  podShipment: ShipmentDto | null = null;
  receivedBy = "";
  podNotes = "";

  ngOnInit(): void {}

  loadShipments(): void {
    if (!this.warehouseId) return;
    this.outboundService.getShipments(this.warehouseId).subscribe((list) => {
      this.shipments.set(list);
    });
  }

  openDispatch(s: ShipmentDto): void {
    this.selectedShipment = s;
  }

  confirmDispatch(): void {
    if (!this.selectedShipment || !this.vehicleNumber || !this.driverName) return;
    this.outboundService.dispatchShipment({
      shipmentId: this.selectedShipment.id,
      vehicleNumber: this.vehicleNumber,
      driverName: this.driverName,
      sealNumber: this.sealNumber
    }).subscribe(() => {
      this.selectedShipment = null;
      this.loadShipments();
    });
  }

  openPod(s: ShipmentDto): void {
    this.podShipment = s;
  }

  confirmPod(): void {
    if (!this.podShipment) return;
    this.outboundService.confirmDelivery({
      shipmentId: this.podShipment.id,
      status: "Delivered",
      receivedBy: this.receivedBy,
      proofOfDeliveryNotes: this.podNotes
    }).subscribe(() => {
      this.podShipment = null;
      this.loadShipments();
    });
  }
}
