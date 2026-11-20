import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { SlicePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { AllocationDto, AllocationPreviewItemDto, OutboundService } from '../services/outbound.service';
import { SalesOrderDto, SalesOrderService } from '../../sales-orders/services/sales-order.service';
import { TaskService, BatchOption } from '../../tasks/services/task.service';
import { ToastService } from '../../../shared/feedback/toast.service';
import { ActiveContextService } from '../../../core/context/active-context.service';
import { PAGE_STYLES } from '../../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../../shared/ui/page-polish';
import { OPS_STYLES } from '../../../shared/ui/ops-styles';

const OPEN_ORDERS = ['Confirmed', 'Allocated', 'PartiallyPicked'];
const STRATEGIES = [
  { value: 'FEFO', label: 'FEFO · earliest expiry first', note: 'Recommended for perfume with expiry dates.' },
  { value: 'FIFO', label: 'FIFO · oldest receipt first', note: 'Use when the batch has no expiry date.' },
];

const LOCAL_STYLES = `
.rs-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.rs-table th { padding: 9px 12px; text-align: start; font-size: 11px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: #78716c; background: #fafaf9; border-bottom: 1px solid #e7e5e4; }
.rs-table td { padding: 12px; border-bottom: 1px solid #f5f5f4; vertical-align: middle; }
.rs-table tr:last-child td { border-bottom: 0; }
.rs-table .num { text-align: end; font-variant-numeric: tabular-nums; }
.rs-wrap { overflow-x: auto; border: 1px solid #e7e5e4; border-radius: 10px; }
.rs-seg { display: inline-flex; gap: 4px; padding: 4px; background: #f5f5f4; border-radius: 10px; }
.rs-seg button { padding: 8px 14px; border: 0; border-radius: 7px; background: transparent; font: inherit; font-size: 12px; font-weight: 600; color: #57534e; cursor: pointer; }
.rs-seg button.on { background: #fff; color: #1c1917; box-shadow: 0 1px 2px rgba(0,0,0,.08); }
.rs-short { color: #b91c1c; font-weight: 700; }
.pk-loc { display: inline-flex; align-items: center; padding: 4px 10px; border-radius: 8px; background: #f5f5f4; font-family: ui-monospace, Menlo, Consolas, monospace; font-size: 12px; font-weight: 700; color: #1c1917; }
.rs-full { color: #047857; font-weight: 700; }
`;

@Component({
  selector: 'app-reservation',
  standalone: true,
  imports: [FormsModule, SlicePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [PAGE_STYLES, PAGE_POLISH, OPS_STYLES, LOCAL_STYLES],
  template: `
    <header class="pp-header">
      <div>
        <div class="pp-eyebrow">Outbound · Allocation & reservation</div>
        <h1 class="pp-title">Stock allocation</h1>
        <p class="pp-subtitle">Preview which bins and batches will cover each order line, then allocate. Change a batch only with a recorded reason.</p>
      </div>
      <div class="pp-actions">
        <button type="button" class="pp-btn pp-btn--ghost" (click)="loadOrders()">Refresh</button>
      </div>
    </header>

    <section class="pp-stats">
      <div class="pp-stat"><div class="pp-stat__label">Orders waiting</div><div class="pp-stat__value pp-stat__value--accent">{{ queue().length }}</div></div>
      <div class="pp-stat"><div class="pp-stat__label">Lines in preview</div><div class="pp-stat__value">{{ previews().length }}</div></div>
      <div class="pp-stat"><div class="pp-stat__label">Short lines</div><div class="pp-stat__value pp-stat__value--danger">{{ shortLines() }}</div></div>
      <div class="pp-stat"><div class="pp-stat__label">Allocated units</div><div class="pp-stat__value pp-stat__value--ok">{{ allocatedUnits() }}</div></div>
    </section>

    <div class="ops-split">
      <aside class="ops-queue">
        <div class="ops-queue__head"><h2 class="ops-queue__title">Orders</h2><span class="ops-muted">{{ queue().length }}</span></div>
        @for (o of queue(); track o.id) {
          <button type="button" class="ops-item" [class.ops-item--active]="order()?.id === o.id" (click)="select(o)">
            <span class="ops-item__main">
              <span class="ops-item__title ops-mono">{{ o.orderNumber }}</span>
              <span class="ops-item__meta">{{ o.customerName }} · {{ o.totalQuantity }} units · {{ o.priority }}</span>
            </span>
            <span [class]="o.status === 'Allocated' ? 'pp-badge pp-badge--ok' : 'pp-badge pp-badge--warn'">{{ o.status }}</span>
          </button>
        } @empty {
          <div class="ops-empty">No open orders in this warehouse.</div>
        }
      </aside>

      <section class="ops-work">
        @if (order(); as o) {
          <div class="ops-work__head">
            <div>
              <div class="pp-eyebrow">{{ o.customerName }} · Requested {{ o.requestedDeliveryDate ? (o.requestedDeliveryDate | slice: 0 : 10) : 'no date' }}</div>
              <h2 class="ops-work__title ops-mono">{{ o.orderNumber }}</h2>
            </div>
            <div class="rs-seg" role="group" aria-label="Allocation strategy">
              @for (s of strategies; track s.value) {
                <button type="button" [class.on]="strategy === s.value" (click)="setStrategy(s.value)">{{ s.value }}</button>
              }
            </div>
          </div>
          <div class="ops-muted">{{ currentStrategy().label }}. {{ currentStrategy().note }}</div>

          <div class="ops-section">
            <div class="ops-section__title">1 · Preview</div>
            <div class="rs-wrap">
              <table class="rs-table">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Bin</th>
                    <th>Batch · expiry</th>
                    <th class="num">Requested</th>
                    <th class="num">Eligible</th>
                    <th>Coverage</th>
                  </tr>
                </thead>
                <tbody>
                  @for (p of previews(); track $index) {
                    <tr>
                      <td><span class="ops-mono">{{ p.itemSku }}</span></td>
                      <td><span class="pk-loc">{{ p.locationCode }}</span></td>
                      <td>
                        {{ p.batchNumber || 'Any batch' }}
                        <div class="ops-muted">{{ p.expiryDate ? (p.expiryDate | slice: 0 : 10) : 'No expiry' }} · {{ p.remainingShelfLifeDays }} days left</div>
                      </td>
                      <td class="num">{{ p.requestedQuantity }}</td>
                      <td class="num">{{ p.eligibleQuantity }}</td>
                      <td><span [class]="p.eligibleQuantity >= p.requestedQuantity ? 'rs-full' : 'rs-short'">{{ p.eligibleQuantity >= p.requestedQuantity ? 'Covered' : 'Short ' + (p.requestedQuantity - p.eligibleQuantity) }}</span></td>
                    </tr>
                  } @empty {
                    <tr><td colspan="6"><div class="ops-empty" style="padding:24px">No preview yet. The preview loads when you pick an order.</div></td></tr>
                  }
                </tbody>
              </table>
            </div>
          </div>

          <div class="ops-foot" style="justify-content:space-between">
            <span class="ops-muted">{{ shortLines() ? shortLines() + ' line(s) cannot be fully covered. Allocate what is available or fix stock first.' : 'Every line is covered by eligible stock.' }}</span>
            <button type="button" class="pp-btn pp-btn--primary" [disabled]="busy() || !previews().length" (click)="allocate()">
              {{ busy() ? 'Allocating…' : 'Allocate order' }}
            </button>
          </div>

          <div class="ops-section">
            <div class="ops-section__title">2 · Allocations · {{ allocations().length }}</div>
            @if (allocations().length) {
              <div class="rs-wrap">
                <table class="rs-table">
                  <thead>
                    <tr><th>Item</th><th>Bin</th><th>Batch</th><th class="num">Allocated</th><th>Status</th><th>Action</th></tr>
                  </thead>
                  <tbody>
                    @for (a of allocations(); track a.id) {
                      <tr>
                        <td><span class="ops-mono">{{ a.itemSku }}</span><div class="ops-muted">{{ a.itemName }}</div></td>
                        <td><span class="pk-loc">{{ a.locationCode }}</span></td>
                        <td>{{ a.batchNumber || '—' }}</td>
                        <td class="num">{{ a.allocatedQuantity }}</td>
                        <td><span class="pp-badge pp-badge--neutral">{{ a.status }}</span></td>
                        <td><button type="button" class="pp-btn pp-btn--ghost pp-btn--sm" (click)="openOverride(a)">Change batch</button></td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            } @else {
              <div class="ops-banner ops-banner--info">Nothing is allocated to this order yet.</div>
            }
          </div>

          @if (overrideTarget(); as a) {
            <div class="ops-section" style="border:1px solid #ead9b3;background:#faf7f0;border-radius:10px;padding:16px">
              <div class="ops-section__title">Change batch · {{ a.itemSku }} from {{ a.locationCode }}</div>
              <div class="ops-form">
                <div class="pp-field">
                  <label for="rs-batch">New batch</label>
                  <select id="rs-batch" class="pp-input" [(ngModel)]="newBatchId">
                    <option value="">Choose a batch</option>
                    @for (b of batches(); track b.id) {
                      <option [value]="b.id" [disabled]="b.isExpired">{{ b.number }}{{ b.isExpired ? ' (expired)' : '' }}</option>
                    }
                  </select>
                </div>
                <div class="pp-field">
                  <label for="rs-reason">Reason (required)</label>
                  <input id="rs-reason" class="pp-input" [(ngModel)]="overrideReason" placeholder="e.g. Customer asked for a later batch" />
                </div>
              </div>
              <div class="ops-foot">
                <button type="button" class="pp-btn pp-btn--ghost" (click)="overrideTarget.set(null)">Cancel</button>
                <button type="button" class="pp-btn pp-btn--primary" [disabled]="busy() || !newBatchId || !overrideReason.trim()" (click)="confirmOverride()">Save batch change</button>
              </div>
            </div>
          }

          <div class="ops-foot" style="justify-content:flex-start">
            <input class="pp-input" style="max-width:280px" [(ngModel)]="releaseReason" placeholder="Reason to release all allocations" aria-label="Release reason" />
            <button type="button" class="pp-btn pp-btn--danger" [disabled]="busy() || !allocations().length || !releaseReason.trim()" (click)="releaseAll()">Release all allocations</button>
          </div>
        } @else {
          <div class="ops-empty">Select an order to preview its stock allocation.</div>
        }
      </section>
    </div>
  `,
})
export class ReservationComponent implements OnInit {
  private readonly outbound = inject(OutboundService);
  private readonly salesOrders = inject(SalesOrderService);
  private readonly taskService = inject(TaskService);
  private readonly toast = inject(ToastService);
  private readonly context = inject(ActiveContextService);
  private readonly route = inject(ActivatedRoute);

  readonly strategies = STRATEGIES;
  readonly orders = signal<SalesOrderDto[]>([]);
  readonly order = signal<SalesOrderDto | null>(null);
  readonly previews = signal<AllocationPreviewItemDto[]>([]);
  readonly allocations = signal<AllocationDto[]>([]);
  readonly overrideTarget = signal<AllocationDto | null>(null);
  readonly batches = signal<BatchOption[]>([]);
  readonly busy = signal(false);

  readonly queue = computed(() => this.orders().filter((o) => OPEN_ORDERS.includes(o.status)));
  readonly shortLines = computed(() => this.previews().filter((p) => p.eligibleQuantity < p.requestedQuantity).length);
  readonly allocatedUnits = computed(() => this.allocations().reduce((n, a) => n + (a.allocatedQuantity || 0), 0));

  strategy = 'FEFO';
  newBatchId = '';
  overrideReason = '';
  releaseReason = '';

  currentStrategy(): (typeof STRATEGIES)[number] {
    return STRATEGIES.find((s) => s.value === this.strategy) ?? STRATEGIES[0];
  }

  ngOnInit(): void {
    this.loadOrders(() => {
      const id = this.route.snapshot.queryParamMap.get('orderId');
      const found = id ? this.orders().find((o) => o.id === id) : undefined;
      if (found) this.select(found);
    });
  }

  loadOrders(done?: () => void): void {
    const warehouse = this.context.context().warehouseId;
    if (!warehouse) return;
    this.salesOrders.getOrders({ warehouseId: warehouse }).subscribe({
      next: (list) => {
        this.orders.set(list ?? []);
        done?.();
      },
      error: () => this.toast.show('Could not load orders.'),
    });
  }

  select(o: SalesOrderDto): void {
    this.order.set(o);
    this.overrideTarget.set(null);
    this.refresh();
  }

  setStrategy(value: string): void {
    this.strategy = value;
    this.refreshPreview();
  }

  allocate(): void {
    const o = this.order();
    if (!o) return;
    this.busy.set(true);
    this.outbound.allocateOrder({ salesOrderId: o.id, preferredStrategy: this.strategy }).subscribe({
      next: (allocs) => {
        this.busy.set(false);
        this.allocations.set(allocs ?? []);
        this.toast.show(`${o.orderNumber} allocated with ${this.strategy}.`);
        this.loadOrders();
        this.refreshPreview();
      },
      error: (err) => {
        this.busy.set(false);
        this.toast.show(this.errorMessage(err, 'Allocation failed. Check the stock and the expiry rules.'));
      },
    });
  }

  openOverride(a: AllocationDto): void {
    this.overrideTarget.set(a);
    this.newBatchId = '';
    this.overrideReason = '';
    this.batches.set([]);
    this.taskService.getItemBatches(a.itemId).subscribe({
      next: (list) => this.batches.set(list ?? []),
      error: () => this.toast.show('Could not load the batches for this item.'),
    });
  }

  confirmOverride(): void {
    const a = this.overrideTarget();
    if (!a) return;
    this.busy.set(true);
    this.outbound.overrideBatch({ allocationId: a.id, newBatchId: this.newBatchId, reason: this.overrideReason.trim() }).subscribe({
      next: () => {
        this.busy.set(false);
        this.overrideTarget.set(null);
        this.toast.show(`Batch changed for ${a.itemSku}.`);
        this.refresh();
      },
      error: (err) => {
        this.busy.set(false);
        this.toast.show(this.errorMessage(err, 'Could not change the batch.'));
      },
    });
  }

  releaseAll(): void {
    const o = this.order();
    if (!o) return;
    this.busy.set(true);
    this.outbound.deallocateOrder(o.id, this.releaseReason.trim()).subscribe({
      next: () => {
        this.busy.set(false);
        this.releaseReason = '';
        this.toast.show(`Allocations released for ${o.orderNumber}.`);
        this.loadOrders();
        this.refresh();
      },
      error: (err) => {
        this.busy.set(false);
        this.toast.show(this.errorMessage(err, 'Could not release the allocations.'));
      },
    });
  }

  private refresh(): void {
    this.refreshPreview();
    const o = this.order();
    if (!o) return;
    this.outbound.getAllocationsByOrder(o.id).subscribe({
      next: (list) => this.allocations.set(list ?? []),
      error: () => this.allocations.set([]),
    });
  }

  private refreshPreview(): void {
    const o = this.order();
    if (!o) return;
    this.outbound.previewAllocation(o.id, this.strategy).subscribe({
      next: (list) => this.previews.set(list ?? []),
      error: () => this.previews.set([]),
    });
  }

  private errorMessage(err: any, fallback: string): string {
    const body = err?.error;
    if (typeof body === 'string' && body) return body;
    if (typeof body?.message === 'string' && body.message) return body.message;
    return fallback;
  }
}
