import { PAGE_STYLES } from '../../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../../shared/ui/page-polish';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { MatButtonModule } from "@angular/material/button";
import { OutboundService, ShipmentDto } from "../services/outbound.service";
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

@Component({
  selector: "app-dispatch",
  standalone: true,
  imports: [TranslatePipe, CommonModule, FormsModule, MatButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [PAGE_STYLES, PAGE_POLISH],
  template: `
    <header class="pp-header">
      <div>
        <div class="pp-eyebrow">Outbound</div>
        <h1 class="pp-title">{{ 'pg.dispatch.1' | t }}</h1>
        <p class="pp-subtitle">Carrier selection, vehicle/driver assignment, package loading scan verification, and proof of delivery.</p>
      </div>
    </header>

    <section class="pp-stats">
      <div class="pp-stat">
        <div class="pp-stat__label">Ready to dispatch</div>
        <div class="pp-stat__value pp-stat__value--accent">{{ readyCount }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">Shipped</div>
        <div class="pp-stat__value pp-stat__value--ok">{{ shippedCount }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">Shipments loaded</div>
        <div class="pp-stat__value">{{ shipments().length }}</div>
      </div>
    </section>

    <section class="pp-panel">
      <div class="pp-toolbar" style="display:flex;gap:12px;align-items:flex-end;flex-wrap:wrap">
        <div class="pp-field" style="min-width:280px;flex:1">
          <label for="ds-wh">Warehouse ID</label>
          <input id="ds-wh" class="pp-input" type="text" [(ngModel)]="warehouseId" placeholder="Warehouse GUID..." />
        </div>
        <button type="button" class="pp-btn pp-btn--primary" (click)="loadShipments()">Load Shipments</button>
      </div>

      <div class="pp-table-wrap">
        <table class="pp-table">
          <thead>
            <tr>
              <th>Shipment #</th>
              <th>Sales Order</th>
              <th>Carrier</th>
              <th>Status</th>
              <th>Packages</th>
              <th class="pp-center">Action</th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let s of shipments()">
              <td><span class="pp-code">{{ s.shipmentNumber }}</span></td>
              <td>{{ s.salesOrderNumber }}</td>
              <td>{{ s.carrier || 'Standard' }}</td>
              <td>
                <span [class]="'pp-badge ' + (s.status === 'Shipped' ? 'pp-badge--ok' : s.status === 'Ready' ? 'pp-badge--warn' : 'pp-badge--neutral')">{{ s.status }}</span>
              </td>
              <td>{{ s.totalPackages }} pkgs <span class="pp-sub" style="margin-top:0">· {{ s.totalWeight }} kg</span></td>
              <td class="pp-center">
                <button *ngIf="s.status === 'Ready'" type="button" class="pp-btn pp-btn--primary pp-btn--sm" (click)="openDispatch(s)">Dispatch Vehicle</button>
                <button *ngIf="s.status === 'Shipped'" type="button" class="pp-btn pp-btn--ghost pp-btn--sm" (click)="openPod(s)">Confirm Delivery (POD)</button>
              </td>
            </tr>
            <tr *ngIf="shipments().length === 0">
              <td colspan="6"><div class="pp-empty">Load a warehouse to see its shipments.</div></td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section *ngIf="selectedShipment" class="pp-card" style="margin-top:20px">
      <div class="pp-card__head">
        <div>
          <h3 class="pp-card__title">Dispatch shipment</h3>
          <div class="pp-sub"><span class="pp-code">{{ selectedShipment.shipmentNumber }}</span></div>
        </div>
      </div>
      <div class="pp-card__body">
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px">
          <div class="pp-field">
            <label for="ds-vehicle">Vehicle Plate Number</label>
            <input id="ds-vehicle" class="pp-input" type="text" [(ngModel)]="vehicleNumber" placeholder="e.g. TRK-9876" />
          </div>
          <div class="pp-field">
            <label for="ds-driver">Driver Name</label>
            <input id="ds-driver" class="pp-input" type="text" [(ngModel)]="driverName" placeholder="Driver full name" />
          </div>
          <div class="pp-field">
            <label for="ds-seal">Seal Number</label>
            <input id="ds-seal" class="pp-input" type="text" [(ngModel)]="sealNumber" placeholder="SEAL-..." />
          </div>
        </div>
      </div>
      <div class="pp-card__foot" style="display:flex;gap:8px">
        <button type="button" class="pp-btn pp-btn--primary" (click)="confirmDispatch()">Post Outbound Dispatch</button>
        <button type="button" class="pp-btn pp-btn--ghost" (click)="selectedShipment = null">Cancel</button>
      </div>
    </section>

    <section *ngIf="podShipment" class="pp-card" style="margin-top:20px">
      <div class="pp-card__head">
        <div>
          <h3 class="pp-card__title">Proof of delivery</h3>
          <div class="pp-sub"><span class="pp-code">{{ podShipment.shipmentNumber }}</span></div>
        </div>
      </div>
      <div class="pp-card__body">
        <div class="pp-field-grid">
          <div class="pp-field">
            <label for="pod-by">Received By (Name / Signature)</label>
            <input id="pod-by" class="pp-input" type="text" [(ngModel)]="receivedBy" placeholder="Customer receiver name" />
          </div>
          <div class="pp-field">
            <label for="pod-notes">Notes / Proof Reference</label>
            <input id="pod-notes" class="pp-input" type="text" [(ngModel)]="podNotes" placeholder="POD notes..." />
          </div>
        </div>
      </div>
      <div class="pp-card__foot" style="display:flex;gap:8px">
        <button type="button" class="pp-btn pp-btn--primary" (click)="confirmPod()">Confirm Delivery</button>
        <button type="button" class="pp-btn pp-btn--ghost" (click)="podShipment = null">Cancel</button>
      </div>
    </section>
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

  ngOnInit(): void {
    if (!this.warehouseId) {
      // Auto-load default demo warehouse WH-MAIN
      this.warehouseId = "00000000-0000-0000-0000-000000000001";
      this.loadShipments();
    }
  }

  loadShipments(): void {
    if (!this.warehouseId) return;
    this.outboundService.getShipments(this.warehouseId).subscribe((list) => {
      this.shipments.set(list);
    });
  }

  get readyCount(): number {
    return this.shipments().filter((s) => s.status === 'Ready').length;
  }

  get shippedCount(): number {
    return this.shipments().filter((s) => s.status === 'Shipped').length;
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
