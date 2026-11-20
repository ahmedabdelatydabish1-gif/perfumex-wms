import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { OutboundService, PackageDto, PackingOrderDto } from '../services/outbound.service';
import { SalesOrderDto, SalesOrderService } from '../../sales-orders/services/sales-order.service';
import { ToastService } from '../../../shared/feedback/toast.service';
import { ActiveContextService } from '../../../core/context/active-context.service';
import { PAGE_STYLES } from '../../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../../shared/ui/page-polish';
import { OPS_STYLES } from '../../../shared/ui/ops-styles';

const PACKABLE = ['Picked', 'PartiallyPicked', 'Packed'];
const SEALED = ['Sealed', 'Closed', 'Completed'];

const LOCAL_STYLES = `
.pa-package { display: grid; gap: 10px; padding: 14px 16px; border: 1px solid #e7e5e4; border-radius: 10px; background: #fff; }
.pa-package--open { border-color: #8a6d3b; box-shadow: 0 0 0 3px rgba(138,109,59,.12); }
.pa-package__head { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
.pa-content { display: flex; flex-wrap: wrap; gap: 6px; }
.pa-chip { display: inline-flex; gap: 6px; align-items: center; padding: 4px 10px; border-radius: 8px; background: #f5f5f4; font-size: 12px; color: #292524; }
.pa-seal { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 10px; align-items: end; }
@media (max-width: 720px) { .pa-seal { grid-template-columns: 1fr; } }
`;

@Component({
  selector: 'app-packing',
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [PAGE_STYLES, PAGE_POLISH, OPS_STYLES, LOCAL_STYLES],
  template: `
    <header class="pp-header">
      <div>
        <div class="pp-eyebrow">Outbound · Packing</div>
        <h1 class="pp-title">Packing station</h1>
        <p class="pp-subtitle">Pack every picked line into a package, scan each item as it goes in, seal the box with its weight, then complete the order.</p>
      </div>
      <div class="pp-actions">
        <div class="pp-field" style="min-width:200px">
          <label for="pa-station" style="color:#cbd5e1">Packing station</label>
          <input id="pa-station" class="pp-input" [(ngModel)]="station" placeholder="e.g. Station 2" />
        </div>
        <button type="button" class="pp-btn pp-btn--ghost" (click)="loadOrders()">Refresh</button>
      </div>
    </header>

    <section class="pp-stats">
      <div class="pp-stat"><div class="pp-stat__label">Ready to pack</div><div class="pp-stat__value pp-stat__value--accent">{{ queue().length }}</div></div>
      <div class="pp-stat"><div class="pp-stat__label">Packages sealed</div><div class="pp-stat__value pp-stat__value--ok">{{ sealedCount() }}</div></div>
      <div class="pp-stat"><div class="pp-stat__label">Open package</div><div class="pp-stat__value">{{ openPackage() ? 1 : 0 }}</div></div>
      <div class="pp-stat"><div class="pp-stat__label">Total weight</div><div class="pp-stat__value">{{ packing()?.totalWeight ?? 0 }} kg</div></div>
    </section>

    <div class="ops-split">
      <aside class="ops-queue">
        <div class="ops-queue__head"><h2 class="ops-queue__title">Orders to pack</h2><span class="ops-muted">{{ queue().length }}</span></div>
        @for (o of queue(); track o.id) {
          <button type="button" class="ops-item" [class.ops-item--active]="order()?.id === o.id" (click)="open(o)">
            <span class="ops-item__main">
              <span class="ops-item__title ops-mono">{{ o.orderNumber }}</span>
              <span class="ops-item__meta">{{ o.customerName }} · {{ o.pickedQuantity }} / {{ o.totalQuantity }} units</span>
            </span>
            <span [class]="o.status === 'Packed' ? 'pp-badge pp-badge--ok' : 'pp-badge pp-badge--warn'">{{ o.status }}</span>
          </button>
        } @empty {
          <div class="ops-empty">No picked orders waiting for packing in this warehouse.</div>
        }
      </aside>

      <section class="ops-work">
        @if (order(); as o) {
          <div class="ops-work__head">
            <div>
              <div class="pp-eyebrow">Sales order · {{ o.customerName }}</div>
              <h2 class="ops-work__title ops-mono">{{ o.orderNumber }}</h2>
            </div>
            @if (packing(); as p) {
              <span class="pp-badge pp-badge--neutral">{{ p.packingOrderNumber }}</span>
            }
          </div>

          <div class="ops-steps" aria-label="Packing steps">
            <span [class]="stepClass(1)"><span class="ops-step__dot">1</span> Create package</span>
            <span class="ops-step__sep"></span>
            <span [class]="stepClass(2)"><span class="ops-step__dot">2</span> Scan items in</span>
            <span class="ops-step__sep"></span>
            <span [class]="stepClass(3)"><span class="ops-step__dot">3</span> Seal with weight</span>
            <span class="ops-step__sep"></span>
            <span [class]="stepClass(4)"><span class="ops-step__dot">4</span> Complete order</span>
          </div>

          @if (!packing()) {
            <div class="ops-banner ops-banner--info">Open the packing order to start packing this sales order.</div>
          }

          @if (packing(); as p) {
            @if (openPackage(); as pkg) {
              <div class="ops-section">
                <div class="ops-section__title">Open package · {{ pkg.packageBarcode }}</div>
                <div class="ops-scan">
                  <div class="pp-field">
                    <label for="pa-barcode">Item barcode</label>
                    <input id="pa-barcode" class="pp-input" [(ngModel)]="scanBarcode" autocomplete="off" placeholder="Scan the item" />
                  </div>
                  <div class="pp-field">
                    <label for="pa-batch">Batch (optional)</label>
                    <input id="pa-batch" class="pp-input" [(ngModel)]="scanBatch" autocomplete="off" placeholder="Batch number" />
                  </div>
                  <div class="pp-field">
                    <label for="pa-qty">Qty</label>
                    <input id="pa-qty" class="pp-input" type="number" min="0.0001" step="any" [(ngModel)]="scanQty" />
                  </div>
                  <button type="button" class="pp-btn pp-btn--primary" [disabled]="busy()" (click)="packItem(pkg)">Pack item</button>
                </div>

                <div class="pa-seal">
                  <div class="pp-field">
                    <label for="pa-weight">Actual weight (kg) to seal</label>
                    <input id="pa-weight" class="pp-input" type="number" min="0.0001" step="any" [(ngModel)]="sealWeight" />
                  </div>
                  <button type="button" class="pp-btn pp-btn--danger" [disabled]="busy() || !pkg.contents.length" (click)="sealPackage(pkg)">Seal package</button>
                </div>
              </div>
            } @else {
              <div class="ops-foot" style="justify-content:flex-start">
                <button type="button" class="pp-btn pp-btn--primary" [disabled]="busy()" (click)="createPackage(p)">New package</button>
                <span class="ops-muted">Every package you create is sealed before the order can be completed.</span>
              </div>
            }

            <div class="ops-section">
              <div class="ops-section__title">Packages · {{ p.packages.length }}</div>
              @for (pkg of p.packages; track pkg.id) {
                <div class="pa-package" [class.pa-package--open]="openPackage()?.id === pkg.id">
                  <div class="pa-package__head">
                    <span class="ops-mono">{{ pkg.packageBarcode }}</span>
                    <span [class]="isSealed(pkg) ? 'pp-badge pp-badge--ok' : 'pp-badge pp-badge--warn'">{{ isSealed(pkg) ? 'Sealed' : 'Open' }}</span>
                    <span class="ops-muted">{{ isSealed(pkg) ? (pkg.grossWeight + ' kg') : ('Est. ' + pkg.estimatedWeight + ' kg') }}</span>
                  </div>
                  <div class="pa-content">
                    @for (c of pkg.contents; track c.id) {
                      <span class="pa-chip"><span class="ops-mono">{{ c.itemSku }}</span> × {{ c.quantity }}{{ c.batchNumber ? ' · ' + c.batchNumber : '' }}</span>
                    } @empty {
                      <span class="ops-muted">No items yet</span>
                    }
                  </div>
                </div>
              } @empty {
                <div class="ops-empty" style="padding:24px">No packages yet.</div>
              }
            </div>

            <div class="ops-foot">
              <button type="button" class="pp-btn pp-btn--primary" [disabled]="busy() || !canComplete(p)" (click)="complete(p)">Complete packing order</button>
            </div>
          } @else {
            <div class="ops-foot">
              <button type="button" class="pp-btn pp-btn--primary" [disabled]="busy()" (click)="openPacking(o)">Open packing order</button>
            </div>
          }
        } @else {
          <div class="ops-empty">Select an order from the queue to start packing.</div>
        }
      </section>
    </div>
  `,
})
export class PackingComponent implements OnInit {
  private readonly outbound = inject(OutboundService);
  private readonly salesOrders = inject(SalesOrderService);
  private readonly toast = inject(ToastService);
  private readonly context = inject(ActiveContextService);

  readonly orders = signal<SalesOrderDto[]>([]);
  readonly order = signal<SalesOrderDto | null>(null);
  readonly packing = signal<PackingOrderDto | null>(null);
  readonly busy = signal(false);
  readonly queue = computed(() => this.orders().filter((o) => PACKABLE.includes(o.status)));
  readonly openPackage = computed<PackageDto | null>(() => this.packing()?.packages.find((p) => !this.isSealed(p)) ?? null);
  readonly sealedCount = computed(() => (this.packing()?.packages ?? []).filter((p) => this.isSealed(p)).length);

  station = '';
  scanBarcode = '';
  scanBatch = '';
  scanQty = 1;
  sealWeight = 0;

  ngOnInit(): void {
    this.loadOrders();
  }

  loadOrders(): void {
    const warehouse = this.context.context().warehouseId;
    if (!warehouse) return;
    this.salesOrders.getOrders({ warehouseId: warehouse }).subscribe({
      next: (list) => this.orders.set(list ?? []),
      error: () => this.toast.show('Could not load orders.'),
    });
  }

  open(o: SalesOrderDto): void {
    this.order.set(o);
    this.packing.set(null);
  }

  openPacking(o: SalesOrderDto): void {
    this.busy.set(true);
    this.outbound.getOrCreatePackingOrder(o.id, this.station.trim() || undefined).subscribe({
      next: (p) => {
        this.busy.set(false);
        this.packing.set(p);
        this.resetScan();
      },
      error: (err) => {
        this.busy.set(false);
        this.toast.show(this.errorMessage(err, 'Could not open the packing order.'));
      },
    });
  }

  createPackage(p: PackingOrderDto): void {
    this.busy.set(true);
    this.outbound.createPackage({ packingOrderId: p.id, estimatedWeight: 0 }).subscribe({
      next: () => {
        this.busy.set(false);
        this.refresh(p.id);
        this.toast.show('New package created.');
      },
      error: (err) => {
        this.busy.set(false);
        this.toast.show(this.errorMessage(err, 'Could not create a package.'));
      },
    });
  }

  packItem(pkg: PackageDto): void {
    if (!this.scanBarcode.trim()) return this.toast.show('Scan the item barcode first.');
    if (!(Number(this.scanQty) > 0)) return this.toast.show('Enter a quantity greater than zero.');
    const p = this.packing();
    if (!p) return;
    this.busy.set(true);
    this.outbound
      .packItem({ packageId: pkg.id, scannedBarcode: this.scanBarcode.trim(), quantity: Number(this.scanQty) })
      .subscribe({
        next: () => {
          this.busy.set(false);
          this.toast.show(`Packed ${this.scanQty} unit(s).`);
          this.scanBarcode = '';
          this.scanBatch = '';
          this.refresh(p.id);
        },
        error: (err) => {
          this.busy.set(false);
          this.toast.show(this.errorMessage(err, 'Item rejected. It is not on this order or the quantity is too high.'));
        },
      });
  }

  sealPackage(pkg: PackageDto): void {
    const p = this.packing();
    const weight = Number(this.sealWeight) > 0 ? Number(this.sealWeight) : pkg.estimatedWeight;
    if (!(weight > 0)) return this.toast.show('Enter the actual weight of the package.');
    if (!p) return;
    this.busy.set(true);
    this.outbound.sealPackage({ packageId: pkg.id, actualWeight: weight }).subscribe({
      next: () => {
        this.busy.set(false);
        this.sealWeight = 0;
        this.refresh(p.id);
        this.toast.show(`Package ${pkg.packageBarcode} sealed at ${weight} kg.`);
      },
      error: (err) => {
        this.busy.set(false);
        this.toast.show(this.errorMessage(err, 'Could not seal the package.'));
      },
    });
  }

  complete(p: PackingOrderDto): void {
    this.busy.set(true);
    this.outbound.completePackingOrder(p.id).subscribe({
      next: (done) => {
        this.busy.set(false);
        this.packing.set(done);
        this.toast.show(`Packing order ${done.packingOrderNumber} completed.`);
        this.loadOrders();
      },
      error: (err) => {
        this.busy.set(false);
        this.toast.show(this.errorMessage(err, 'Seal every package before completing.'));
      },
    });
  }

  canComplete(p: PackingOrderDto): boolean {
    return p.packages.length > 0 && p.packages.every((pkg) => this.isSealed(pkg) || !pkg.contents.length) && p.packages.some((pkg) => this.isSealed(pkg));
  }

  isSealed(pkg: PackageDto): boolean {
    return SEALED.includes(pkg.status);
  }

  stepClass(step: number): string {
    const p = this.packing();
    const packed = (p?.packages ?? []).some((pkg) => pkg.contents.length > 0);
    const sealed = this.sealedCount() > 0;
    const done = [!!p, packed, sealed, p?.status === 'Completed'];
    const active = !p ? 0 : !packed ? 2 : !sealed ? 2 : 3;
    if (done[step - 1]) return 'ops-step ops-step--done';
    if (step - 1 === active) return 'ops-step ops-step--active';
    return 'ops-step';
  }

  private refresh(_packingOrderId: string): void {
    const o = this.order();
    if (!o) return;
    this.outbound.getOrCreatePackingOrder(o.id, this.station.trim() || undefined).subscribe({
      next: (p) => this.packing.set(p),
    });
  }

  private resetScan(): void {
    this.scanBarcode = '';
    this.scanBatch = '';
    this.scanQty = 1;
    this.sealWeight = 0;
  }

  private errorMessage(err: any, fallback: string): string {
    const body = err?.error;
    if (typeof body === 'string' && body) return body;
    if (typeof body?.message === 'string' && body.message) return body.message;
    return fallback;
  }
}
