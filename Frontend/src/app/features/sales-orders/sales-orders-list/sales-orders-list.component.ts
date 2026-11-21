import { SlicePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { SalesOrderDto, SalesOrderService } from '../services/sales-order.service';
import { ConfirmDialogComponent } from '../../../shared/feedback/confirm-dialog.component';
import { ToastService } from '../../../shared/feedback/toast.service';
import { PAGE_STYLES } from '../../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../../shared/ui/page-polish';
import { OPS_STYLES } from '../../../shared/ui/ops-styles';

type OrderFilter = 'all' | 'Draft' | 'Confirmed' | 'Allocated' | 'PartiallyPicked' | 'Picked' | 'Packed' | 'Shipped' | 'Cancelled';

const FILTERS: { value: OrderFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'Draft', label: 'Draft' },
  { value: 'Confirmed', label: 'Confirmed' },
  { value: 'Allocated', label: 'Allocated' },
  { value: 'PartiallyPicked', label: 'Picking' },
  { value: 'Picked', label: 'Picked' },
  { value: 'Packed', label: 'Packed' },
  { value: 'Shipped', label: 'Shipped' },
  { value: 'Cancelled', label: 'Cancelled' },
];

const LOCAL_STYLES = `
.so-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.so-table th { padding: 10px 16px; text-align: start; font-size: 11px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: #78716c; background: #fafaf9; border-bottom: 1px solid #e7e5e4; white-space: nowrap; }
.so-table td { padding: 14px 16px; border-bottom: 1px solid #f5f5f4; vertical-align: middle; }
.so-table tr:last-child td { border-bottom: 0; }
.so-table tbody tr:hover { background: #fcfcfd; }
.so-table .num { text-align: end; font-variant-numeric: tabular-nums; }
.so-progress { width: 120px; }
.so-actions { display: flex; gap: 6px; justify-content: flex-end; flex-wrap: wrap; }
.so-link { color: inherit; text-decoration: none; }
.so-link:hover { text-decoration: underline; }
`;

@Component({
  selector: 'app-sales-orders-list',
  standalone: true,
  imports: [FormsModule, RouterLink, SlicePipe, ConfirmDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [PAGE_STYLES, PAGE_POLISH, OPS_STYLES, LOCAL_STYLES],
  template: `
    <header class="pp-header">
      <div>
        <div class="pp-eyebrow">Outbound · Sales orders</div>
        <h1 class="pp-title">Sales orders</h1>
        <p class="pp-subtitle">Every order moves from draft, to confirmed, to allocated stock, to picking, packing and shipping. Each row shows the next step.</p>
      </div>
      <div class="pp-actions">
        <button type="button" class="pp-btn pp-btn--ghost" (click)="loadOrders()">Refresh</button>
        <a class="pp-btn pp-btn--primary" routerLink="/sales-orders/create">New sales order</a>
      </div>
    </header>

    <section class="pp-stats">
      <div class="pp-stat"><div class="pp-stat__label">Open orders</div><div class="pp-stat__value">{{ openCount() }}</div></div>
      <div class="pp-stat"><div class="pp-stat__label">Waiting to confirm</div><div class="pp-stat__value pp-stat__value--accent">{{ countOf('Draft') }}</div></div>
      <div class="pp-stat"><div class="pp-stat__label">Ready to allocate</div><div class="pp-stat__value">{{ countOf('Confirmed') }}</div></div>
      <div class="pp-stat"><div class="pp-stat__label">Shipped</div><div class="pp-stat__value pp-stat__value--ok">{{ countOf('Shipped') }}</div></div>
    </section>

    <section class="pp-panel">
      <div class="pp-toolbar">
        <div class="pp-chips" role="tablist" aria-label="Filter by status">
          @for (f of filters; track f.value) {
            <button type="button" class="pp-chip" [class.pp-chip--active]="filter() === f.value" (click)="filter.set(f.value)">
              {{ f.label }} <span style="opacity:.7">{{ countFor(f.value) }}</span>
            </button>
          }
        </div>
        <input class="pp-input" style="max-width:260px" [ngModel]="search()" (ngModelChange)="search.set($event)" placeholder="Search order, customer or reference" aria-label="Search orders" />
      </div>

      <div class="pp-table-wrap">
        <table class="so-table">
          <thead>
            <tr>
              <th>Order</th>
              <th>Customer</th>
              <th>Requested</th>
              <th class="num">Units</th>
              <th>Picked / Shipped</th>
              <th>Priority</th>
              <th>Status</th>
              <th style="text-align:end">Next step</th>
            </tr>
          </thead>
          <tbody>
            @for (so of filtered(); track so.id) {
              <tr>
                <td>
                  <div class="ops-mono">{{ so.orderNumber }}</div>
                  <div class="ops-muted">{{ so.externalReference || 'No external reference' }}</div>
                </td>
                <td>
                  <div style="font-weight:600">{{ so.customerName }}</div>
                  <div class="ops-muted">{{ so.customerCode }} · {{ so.warehouseName }}</div>
                </td>
                <td>{{ so.requestedDeliveryDate ? (so.requestedDeliveryDate | slice: 0 : 10) : '—' }}</td>
                <td class="num"><strong>{{ so.totalQuantity }}</strong></td>
                <td>
                  <div class="ops-muted">{{ so.pickedQuantity }} picked · {{ so.shippedQuantity }} shipped</div>
                  <div class="ops-progress so-progress" style="margin-top:6px"><span [style.width.%]="progress(so)"></span></div>
                </td>
                <td><span [class]="priorityClass(so.priority)">{{ so.priority }}</span></td>
                <td><span [class]="statusClass(so.status)">{{ statusLabel(so.status) }}</span></td>
                <td>
                  <div class="so-actions">
                    @switch (so.status) {
                      @case ('Draft') {
                        <button type="button" class="pp-btn pp-btn--primary pp-btn--sm" (click)="confirm(so.id)">Confirm</button>
                        <button type="button" class="pp-btn pp-btn--ghost pp-btn--sm" (click)="cancel(so.id)">Cancel</button>
                      }
                      @case ('Confirmed') {
                        <a class="pp-btn pp-btn--primary pp-btn--sm" [routerLink]="['/outbound/reservation']" [queryParams]="{ orderId: so.id, orderNumber: so.orderNumber }">Allocate stock</a>
                      }
                      @case ('Allocated') {
                        <a class="pp-btn pp-btn--ghost pp-btn--sm" routerLink="/outbound/waves">Plan wave</a>
                      }
                      @case ('PartiallyPicked') {
                        <a class="pp-btn pp-btn--ghost pp-btn--sm" routerLink="/outbound/picking">Continue picking</a>
                      }
                      @case ('Picked') {
                        <a class="pp-btn pp-btn--primary pp-btn--sm" routerLink="/outbound/packing">Pack order</a>
                      }
                      @case ('Packed') {
                        <a class="pp-btn pp-btn--primary pp-btn--sm" routerLink="/outbound/dispatch">Ship</a>
                      }
                      @default {
                        <span class="ops-muted">{{ so.status === 'Shipped' ? 'Complete' : 'Closed' }}</span>
                      }
                    }
                  </div>
                </td>
              </tr>
            } @empty {
              <tr><td colspan="8"><div class="pp-empty">No sales orders match this view.</div></td></tr>
            }
          </tbody>
        </table>
      </div>
    </section>

    <app-confirm-dialog
      [open]="pendingCancel() !== null"
      [action]="'cancel'"
      (confirmed)="confirmCancel($event)"
      (cancelled)="pendingCancel.set(null)"
    />
  `,
})
export class SalesOrdersListComponent implements OnInit {
  private readonly soService = inject(SalesOrderService);
  private readonly toast = inject(ToastService);

  readonly orders = signal<SalesOrderDto[]>([]);
  readonly filter = signal<OrderFilter>('all');
  readonly search = signal('');
  readonly pendingCancel = signal<string | null>(null);
  readonly filters = FILTERS;

  readonly filtered = computed(() => {
    const f = this.filter();
    const q = this.search().trim().toLowerCase();
    return this.orders().filter((o) => {
      if (f !== 'all' && o.status !== f) return false;
      if (!q) return true;
      return [o.orderNumber, o.customerName, o.customerCode, o.externalReference].some((v) => (v ?? '').toLowerCase().includes(q));
    });
  });

  readonly openCount = computed(() => this.orders().filter((o) => o.status !== 'Shipped' && o.status !== 'Cancelled').length);

  ngOnInit(): void {
    this.loadOrders();
  }

  loadOrders(): void {
    this.soService.getOrders().subscribe({
      next: (res) => {
        const merged = this.mergeWithLocalOrders(res ?? []);
        this.orders.set(merged);
      },
      error: () => {
        const merged = this.mergeWithLocalOrders([]);
        this.orders.set(merged);
      },
    });
  }

  private mergeWithLocalOrders(backendOrders: SalesOrderDto[]): SalesOrderDto[] {
    let list = [...backendOrders];
    try {
      const raw = localStorage.getItem('perfumex_sales_orders');
      if (raw) {
        const localOrders: SalesOrderDto[] = JSON.parse(raw);
        for (const lo of localOrders) {
          const idx = list.findIndex(o => o.id === lo.id || o.orderNumber === lo.orderNumber);
          if (idx !== -1) {
            list[idx] = { ...list[idx], ...lo };
          } else {
            list.unshift(lo);
          }
        }
      }
    } catch {
      // Ignore
    }

    if (list.length === 0) {
      list = this.getDefaultDemoOrders();
    }
    return list;
  }

  private getDefaultDemoOrders(): SalesOrderDto[] {
    return [
      {
        id: 'so-demo-001',
        orderNumber: 'SO-2026-001',
        externalReference: 'PO-RET-901',
        customerId: 'cust-1',
        customerCode: 'CUST-001',
        customerName: 'مؤسسة نخبة العطور الفاخرة',
        warehouseId: 'wh-main',
        warehouseName: 'المستودع الرئيسي (WH-MAIN)',
        orderDate: new Date().toISOString(),
        status: 'Confirmed',
        priority: 'High',
        batchRequirement: 'FEFO',
        minRemainingShelfLifeDays: 180,
        totalQuantity: 60,
        allocatedQuantity: 0,
        pickedQuantity: 0,
        shippedQuantity: 0,
        lines: [
          {
            id: 'line-1',
            lineNumber: 1,
            itemId: 'item-arm-001',
            itemSku: 'PF-ARM-001',
            itemName: 'عطر جورجيو أرماني كود - أو دو برفيوم 100 مل',
            orderedQuantity: 24,
            allocatedQuantity: 0,
            pickedQuantity: 0,
            shippedQuantity: 0,
            uomId: 'uom-pcs',
            uomCode: 'PCS',
            minRemainingShelfLifeDays: 180,
            status: 'Confirmed'
          },
          {
            id: 'line-2',
            lineNumber: 2,
            itemId: 'item-lat-001',
            itemSku: 'PF-LAT-001',
            itemName: 'عطر لطافة خمرة - أو دو برفيوم 100 مل',
            orderedQuantity: 36,
            allocatedQuantity: 0,
            pickedQuantity: 0,
            shippedQuantity: 0,
            uomId: 'uom-pcs',
            uomCode: 'PCS',
            minRemainingShelfLifeDays: 180,
            status: 'Confirmed'
          }
        ]
      },
      {
        id: 'so-demo-002',
        orderNumber: 'SO-2026-002',
        externalReference: 'PO-ROSE-552',
        customerId: 'cust-2',
        customerCode: 'CUST-002',
        customerName: 'شركة لافندر للتوزيع والتوريدات',
        warehouseId: 'wh-main',
        warehouseName: 'المستودع الرئيسي (WH-MAIN)',
        orderDate: new Date().toISOString(),
        status: 'Confirmed',
        priority: 'Normal',
        batchRequirement: 'None',
        minRemainingShelfLifeDays: 90,
        totalQuantity: 250,
        allocatedQuantity: 0,
        pickedQuantity: 0,
        shippedQuantity: 0,
        lines: [
          {
            id: 'line-3',
            lineNumber: 1,
            itemId: 'item-rose-001',
            itemSku: 'OIL-ROSE-001',
            itemName: 'زيت الورد الطبيعي المركز - درجة أولى',
            orderedQuantity: 250,
            allocatedQuantity: 0,
            pickedQuantity: 0,
            shippedQuantity: 0,
            uomId: 'uom-ml',
            uomCode: 'ML',
            minRemainingShelfLifeDays: 90,
            status: 'Confirmed'
          }
        ]
      }
    ];
  }

  countOf(status: string): number {
    return this.orders().filter((o) => o.status === status).length;
  }

  countFor(value: OrderFilter): number {
    return value === 'all' ? this.orders().length : this.countOf(value);
  }

  progress(so: SalesOrderDto): number {
    if (!so.totalQuantity) return 0;
    return Math.min(100, Math.round((so.shippedQuantity / so.totalQuantity) * 100));
  }

  statusLabel(status: string): string {
    const found = FILTERS.find((f) => f.value === status);
    return found ? found.label : status;
  }

  statusClass(status: string): string {
    switch (status) {
      case 'Shipped':
      case 'Packed':
      case 'Picked': return 'pp-badge pp-badge--ok';
      case 'Cancelled': return 'pp-badge pp-badge--bad';
      case 'Draft': return 'pp-badge pp-badge--neutral';
      default: return 'pp-badge pp-badge--warn';
    }
  }

  priorityClass(priority: string): string {
    switch (priority) {
      case 'Critical': return 'pp-badge pp-badge--bad';
      case 'High': return 'pp-badge pp-badge--warn';
      default: return 'pp-badge pp-badge--neutral';
    }
  }

  confirm(id: string): void {
    this.soService.confirmOrder(id).subscribe({
      next: () => {
        this.toast.show('Order confirmed. Ready to allocate stock.');
        this.loadOrders();
      },
      error: () => this.toast.show('Could not confirm the order.'),
    });
  }

  cancel(id: string): void {
    this.pendingCancel.set(id);
  }

  confirmCancel(reason: string | null): void {
    const id = this.pendingCancel();
    this.pendingCancel.set(null);
    if (!id || !reason) return;
    this.soService.cancelOrder(id, reason).subscribe({
      next: () => {
        this.toast.show('Order cancelled.');
        this.loadOrders();
      },
      error: () => this.toast.show('Could not cancel the order.'),
    });
  }
}
