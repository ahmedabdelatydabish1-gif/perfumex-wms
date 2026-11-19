import { PAGE_STYLES } from '../../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../../shared/ui/page-polish';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { MatButtonModule } from "@angular/material/button";
import { OutboundService, PackingOrderDto } from "../services/outbound.service";
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

@Component({
  selector: "app-packing",
  standalone: true,
  imports: [TranslatePipe, CommonModule, FormsModule, MatButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [PAGE_STYLES, PAGE_POLISH],
  template: `
    <header class="pp-header">
      <div>
        <div class="pp-eyebrow">Outbound</div>
        <h1 class="pp-title">{{ 'pg.packing.1' | t }}</h1>
        <p class="pp-subtitle">Scan picked items, match quantities, suggest package types, verify weight tolerance, and generate labels.</p>
      </div>
    </header>

    <section class="pp-panel">
      <div class="pp-toolbar" style="display:flex;gap:12px;align-items:flex-end;flex-wrap:wrap">
        <div class="pp-field" style="min-width:280px;flex:1">
          <label for="pk-so">Sales Order ID</label>
          <input id="pk-so" class="pp-input" type="text" [(ngModel)]="salesOrderId" placeholder="Sales Order GUID..." />
        </div>
        <button type="button" class="pp-btn pp-btn--primary" (click)="loadPackingOrder()">Open Packing Station</button>
      </div>
    </section>

    <section *ngIf="!packingOrder()" class="pp-panel" style="margin-top:20px">
      <div class="pp-empty">Enter a sales order ID to open its packing station.</div>
    </section>

    <ng-container *ngIf="packingOrder()">
      <section class="pp-panel" style="margin-top:20px">
        <div class="pp-toolbar" style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
          <div>
            <div class="pp-eyebrow">Packing order</div>
            <div class="pp-strong" style="font-size:20px">{{ packingOrder()?.packingOrderNumber }}</div>
            <div class="pp-sub">Order {{ packingOrder()?.salesOrderNumber }} · Status {{ packingOrder()?.status }}</div>
          </div>
          <div class="pp-actions">
            <button type="button" class="pp-btn pp-btn--ghost" (click)="addPackage()">+ New Carton/Box</button>
            <button type="button" class="pp-btn pp-btn--primary" (click)="completePacking()">Complete Packing</button>
          </div>
        </div>
      </section>

      <section style="display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:16px;margin-top:20px">
        <article *ngFor="let pkg of packingOrder()?.packages" class="pp-card">
          <div class="pp-card__head">
            <div>
              <div class="pp-code">{{ pkg.packageBarcode }}</div>
              <div class="pp-sub" style="margin-top:4px">Status {{ pkg.status }}</div>
            </div>
            <span class="pp-badge pp-badge--neutral">Gross {{ pkg.grossWeight }} kg</span>
          </div>

          <div class="pp-card__body">
            <div *ngIf="pkg.status === 'Open'" class="pp-field">
              <label>Scan item into box</label>
              <div style="display:flex;gap:8px">
                <input class="pp-input" type="text" [(ngModel)]="itemBarcodes[pkg.id]" placeholder="Item barcode / SKU..." style="flex:1" />
                <input class="pp-input" type="number" [(ngModel)]="itemQtys[pkg.id]" placeholder="Qty" style="width:88px" />
                <button type="button" class="pp-btn pp-btn--primary" (click)="packItem(pkg.id)">Pack</button>
              </div>
            </div>

            <div class="pp-table-wrap">
              <table class="pp-table">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Batch</th>
                    <th class="pp-center">Qty</th>
                  </tr>
                </thead>
                <tbody>
                  <tr *ngFor="let c of pkg.contents">
                    <td class="pp-strong">{{ c.itemSku }}</td>
                    <td>{{ c.batchNumber || 'N/A' }}</td>
                    <td class="pp-center pp-num">{{ c.quantity }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div *ngIf="pkg.status === 'Open'" class="pp-card__foot" style="display:flex;gap:8px;align-items:center">
            <input class="pp-input" type="number" [(ngModel)]="weights[pkg.id]" placeholder="Actual weight (kg)" style="width:170px" />
            <button type="button" class="pp-btn pp-btn--primary" (click)="sealPackage(pkg.id)">Seal &amp; Verify Weight</button>
          </div>
        </article>
      </section>
    </ng-container>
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
