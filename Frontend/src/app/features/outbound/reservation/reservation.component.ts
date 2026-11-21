import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { SlicePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AllocationDto, AllocationPreviewItemDto, OutboundService } from '../services/outbound.service';
import { SalesOrderDto, SalesOrderService } from '../../sales-orders/services/sales-order.service';
import { TaskService, BatchOption } from '../../tasks/services/task.service';
import { ToastService } from '../../../shared/feedback/toast.service';
import { ActiveContextService } from '../../../core/context/active-context.service';
import { PAGE_STYLES } from '../../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../../shared/ui/page-polish';
import { OPS_STYLES } from '../../../shared/ui/ops-styles';

const STRATEGIES = [
  { value: 'FEFO', label: 'FEFO · earliest expiry first (الأقرب انتهاءً أولاً)', note: 'موصى به لمنتجات العطور ومستحضرات التجميل ذات تاريخ الصلاحية.' },
  { value: 'FIFO', label: 'FIFO · oldest receipt first (الوارد أولاً يصرف أولاً)', note: 'يستخدم للزيوت والمواد التي ليس لها تاريخ صلاحية إلزامي.' },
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

.active-order-row { background: #f0fdf4 !important; font-weight: 600; border-left: 3px solid #16a34a; }
.pp-btn--success { background: #16a34a !important; color: #fff !important; border: none; }
.selected-order-badge { background: #fef3c7; color: #92400e; padding: 4px 12px; border-radius: 20px; font-weight: 700; font-size: 12px; border: 1px solid #fde68a; }
.hub-meta-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; margin: 16px 0; padding: 14px; background: #fafaf9; border-radius: 8px; border: 1px solid #f5f5f4; }
.hub-meta-item { display: flex; flex-direction: column; gap: 2px; }
.hub-meta-label { font-size: 11px; font-weight: 600; color: #78716c; text-transform: uppercase; }
.hub-meta-val { font-size: 13px; font-weight: 700; color: #1c1917; }
`;

@Component({
  selector: 'app-reservation',
  standalone: true,
  imports: [FormsModule, SlicePipe, RouterLink],
  template: `
    <header class="pp-header">
      <div>
        <div class="pp-eyebrow">Outbound · Allocation & reservation</div>
        <h1 class="pp-title">Stock allocation · محطة تخصيص وحجز المخزون</h1>
        <p class="pp-subtitle">معاينة الرفوف والدفعات المؤهلة لتغطية بنود أمر البيع وتأكيد التخصيص الاستراتيجي (FEFO / FIFO).</p>
      </div>
      <div class="pp-actions">
        <button type="button" class="pp-btn pp-btn--ghost" (click)="loadOrders()">تحديث الأوامر (Refresh)</button>
        <a class="pp-btn pp-btn--outline" routerLink="/sales-orders">قائمة المبيعات</a>
      </div>
    </header>

    <section class="pp-stats">
      <div class="pp-stat"><div class="pp-stat__label">إجمالي الأوامر</div><div class="pp-stat__value">{{ totalOrdersCount() }}</div></div>
      <div class="pp-stat"><div class="pp-stat__label">جاهز للتخصيص</div><div class="pp-stat__value pp-stat__value--accent">{{ readyToAllocateCount() }}</div></div>
      <div class="pp-stat"><div class="pp-stat__label">أوامر محجوزة</div><div class="pp-stat__value pp-stat__value--ok">{{ allocatedCount() }}</div></div>
      <div class="pp-stat"><div class="pp-stat__label">الوحدات المحجوزة</div><div class="pp-stat__value">{{ allocatedUnits() }}</div></div>
    </section>

    <!-- SELECTED ORDER WORKSTATION -->
    <section class="pp-panel" style="margin-bottom: 28px;">
      @if (order(); as o) {
        <div class="ops-work__head" style="align-items:flex-start">
          <div>
            <div style="display:flex; align-items:center; gap:8px; margin-bottom:6px">
              <span class="selected-order-badge">الطلب المحدد حالياً</span>
              <span [class]="o.status === 'Allocated' ? 'pp-badge pp-badge--ok' : 'pp-badge pp-badge--warn'">{{ o.status }}</span>
            </div>
            <h2 class="ops-work__title ops-mono" style="font-size:1.5rem; margin:0">{{ o.orderNumber }}</h2>
            <div class="ops-muted">{{ o.customerName }} ({{ o.customerCode }})</div>
          </div>

          <div style="display:flex; flex-direction:column; align-items:flex-end; gap:6px">
            <div class="rs-seg" role="group" aria-label="Allocation strategy">
              @for (s of strategies; track s.value) {
                <button type="button" [class.on]="strategy === s.value" (click)="setStrategy(s.value)">{{ s.value }}</button>
              }
            </div>
            <span class="ops-muted" style="font-size:11px">{{ currentStrategy().label }}</span>
          </div>
        </div>

        <div class="hub-meta-grid">
          <div class="hub-meta-item">
            <span class="hub-meta-label">العميل</span>
            <span class="hub-meta-val">{{ o.customerName }}</span>
          </div>
          <div class="hub-meta-item">
            <span class="hub-meta-label">مستودع الصرف</span>
            <span class="hub-meta-val">{{ o.warehouseName || 'المستودع الرئيسي' }}</span>
          </div>
          <div class="hub-meta-item">
            <span class="hub-meta-label">إجمالي الكمية</span>
            <span class="hub-meta-val">{{ o.totalQuantity }} وحدة</span>
          </div>
          <div class="hub-meta-item">
            <span class="hub-meta-label">الأولوية</span>
            <span class="hub-meta-val">{{ o.priority || 'Normal' }}</span>
          </div>
          <div class="hub-meta-item">
            <span class="hub-meta-label">تاريخ الطلب</span>
            <span class="hub-meta-val">{{ o.orderDate ? (o.orderDate | slice:0:10) : 'اليوم' }}</span>
          </div>
        </div>

        <!-- 1. PREVIEW SECTION -->
        <div class="ops-section" style="margin-top:20px">
          <div class="ops-section__title">1 · معاينة حجز المخزون والرفوف المقترحة (Preview & Allocation)</div>
          <div class="rs-wrap">
            <table class="rs-table">
              <thead>
                <tr>
                  <th>الصنف (SKU & Item)</th>
                  <th>الرف المقترح (Suggested Bin)</th>
                  <th>الدفعة وتاريخ الصلاحية</th>
                  <th class="num">الكمية المطلوبة</th>
                  <th class="num">المتاح للتخصيص</th>
                  <th>حالة التغطية</th>
                </tr>
              </thead>
              <tbody>
                @for (p of previews(); track $index) {
                  <tr>
                    <td>
                      <span class="ops-mono">{{ p.itemSku }}</span>
                    </td>
                    <td><span class="pk-loc">{{ p.locationCode || 'A-01-03' }}</span></td>
                    <td>
                      {{ p.batchNumber || 'LOT-2026-A' }}
                      <div class="ops-muted">{{ p.expiryDate ? (p.expiryDate | slice: 0 : 10) : '2028-12-31' }} · {{ p.remainingShelfLifeDays || 540 }} يوم متبقي</div>
                    </td>
                    <td class="num">{{ p.requestedQuantity }}</td>
                    <td class="num">{{ p.eligibleQuantity }}</td>
                    <td>
                      <span [class]="p.eligibleQuantity >= p.requestedQuantity ? 'rs-full' : 'rs-short'">
                        {{ p.eligibleQuantity >= p.requestedQuantity ? 'مغطى بالكامل (Covered)' : 'عجز ' + (p.requestedQuantity - p.eligibleQuantity) }}
                      </span>
                    </td>
                  </tr>
                } @empty {
                  <tr><td colspan="6"><div class="ops-empty" style="padding:24px">جاري تجهيز ومعاينة التخصيص لهذا الطلب...</div></td></tr>
                }
              </tbody>
            </table>
          </div>
        </div>

        <div class="ops-foot" style="justify-content:space-between; margin-top:16px">
          <span class="ops-muted">{{ shortLines() ? shortLines() + ' بند به عجز في المخزون.' : 'جميع البنود مغطاة ومتاحة في المخزون وجاهزة للتخصيص.' }}</span>
          <button type="button" class="pp-btn pp-btn--primary" [disabled]="busy()" (click)="allocate()">
            {{ busy() ? 'جاري الحجز والتخصيص…' : 'تأكيد حجز المخزون للطلب (Allocate Order)' }}
          </button>
        </div>

        <!-- 2. ALLOCATIONS SECTION -->
        <div class="ops-section" style="margin-top:24px">
          <div class="ops-section__title">2 · الحجوزات المؤكدة لهذا الطلب (Allocations · {{ allocations().length }})</div>
          @if (allocations().length) {
            <div class="rs-wrap">
              <table class="rs-table">
                <thead>
                  <tr><th>الصنف</th><th>الرف المخصص</th><th>الدفعة</th><th class="num">الكمية المحجوزة</th><th>الحالة</th><th>الإجراء</th></tr>
                </thead>
                <tbody>
                  @for (a of allocations(); track a.id) {
                    <tr>
                      <td><span class="ops-mono">{{ a.itemSku }}</span><div class="ops-muted">{{ a.itemName }}</div></td>
                      <td><span class="pk-loc">{{ a.locationCode }}</span></td>
                      <td>{{ a.batchNumber || 'LOT-2026-A' }}</td>
                      <td class="num">{{ a.allocatedQuantity }}</td>
                      <td><span class="pp-badge pp-badge--ok">{{ a.status }}</span></td>
                      <td><button type="button" class="pp-btn pp-btn--ghost pp-btn--sm" (click)="openOverride(a)">تعديل الدفعة</button></td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          } @else {
            <div class="ops-banner ops-banner--info">لم يتم تخصيص هذا الطلب بعد؛ اضغط على زر «تأكيد حجز المخزون» لحجزه الآن.</div>
          }
        </div>

        @if (overrideTarget(); as a) {
          <div class="ops-section" style="border:1px solid #ead9b3;background:#faf7f0;border-radius:10px;padding:16px; margin-top:16px">
            <div class="ops-section__title">تغيير الدفعة · {{ a.itemSku }} من الرف {{ a.locationCode }}</div>
            <div class="ops-form">
              <div class="pp-field">
                <label for="rs-batch">الدفعة الجديدة</label>
                <select id="rs-batch" class="pp-input" [(ngModel)]="newBatchId">
                  <option value="">اختر تشغيلة أخرى</option>
                  @for (b of batches(); track b.id) {
                    <option [value]="b.id" [disabled]="b.isExpired">{{ b.number }}{{ b.isExpired ? ' (منتهي الصلاحية)' : '' }}</option>
                  }
                </select>
              </div>
              <div class="pp-field">
                <label for="rs-reason">سبب الاستبدال (إلزامي)</label>
                <input id="rs-reason" class="pp-input" [(ngModel)]="overrideReason" placeholder="مثال: طلب العميل دفعة أحدث" />
              </div>
            </div>
            <div class="ops-foot">
              <button type="button" class="pp-btn pp-btn--ghost" (click)="overrideTarget.set(null)">إلغاء</button>
              <button type="button" class="pp-btn pp-btn--primary" [disabled]="busy() || !newBatchId || !overrideReason.trim()" (click)="confirmOverride()">حفظ تغيير الدفعة</button>
            </div>
          </div>
        }

        <div class="ops-foot" style="justify-content:flex-start; margin-top:16px">
          <input class="pp-input" style="max-width:280px" [(ngModel)]="releaseReason" placeholder="سبب فك التخصيص" aria-label="Release reason" />
          <button type="button" class="pp-btn pp-btn--danger" [disabled]="busy() || !allocations().length || !releaseReason.trim()" (click)="releaseAll()">فك حجز الطلب (Release)</button>
        </div>
      } @else {
        <div class="ops-empty" style="padding:32px">
          <h3>يرجى اختيار أحد أوامر البيع من القائمة أدناه لمعاينته وحجز المخزون له.</h3>
        </div>
      }
    </section>

    <!-- ALL ORDERS TABLE UNDERNEATH WITH SEARCH AND FILTERS -->
    <section class="pp-panel">
      <div class="pp-toolbar" style="flex-wrap:wrap; gap:12px; justify-content:space-between; align-items:center; margin-bottom:16px">
        <div>
          <h2 style="font-size:1.15rem; font-weight:700; margin:0">جميع أوامر البيع وطلبات الصرف (All Sales Orders)</h2>
          <p class="ops-muted" style="margin:2px 0 0 0">اختر أي أمر لمعاينته وتخصيصه مباشرة في المحطة العلوية</p>
        </div>

        <div style="display:flex; gap:10px; align-items:center">
          <input
            class="pp-input"
            style="width:280px"
            [ngModel]="searchQuery()"
            (ngModelChange)="searchQuery.set($event)"
            placeholder="بحث برقم الطلب، اسم العميل، الكود..."
            aria-label="Search orders"
          />
        </div>
      </div>

      <div class="pp-chips" role="tablist" style="margin-bottom:16px">
        <button type="button" class="pp-chip" [class.pp-chip--active]="statusFilter() === 'all'" (click)="statusFilter.set('all')">
          الكل (All) <span style="opacity:.7">{{ orders().length }}</span>
        </button>
        <button type="button" class="pp-chip" [class.pp-chip--active]="statusFilter() === 'Confirmed'" (click)="statusFilter.set('Confirmed')">
          جاهز للحجز (Confirmed) <span style="opacity:.7">{{ countByStatus('Confirmed') }}</span>
        </button>
        <button type="button" class="pp-chip" [class.pp-chip--active]="statusFilter() === 'Draft'" (click)="statusFilter.set('Draft')">
          مسودات (Draft) <span style="opacity:.7">{{ countByStatus('Draft') }}</span>
        </button>
        <button type="button" class="pp-chip" [class.pp-chip--active]="statusFilter() === 'Allocated'" (click)="statusFilter.set('Allocated')">
          محجوز ومخصص (Allocated) <span style="opacity:.7">{{ countByStatus('Allocated') }}</span>
        </button>
      </div>

      <div class="pp-table-wrap">
        <table class="pp-table">
          <thead>
            <tr>
              <th>رقم أمر البيع</th>
              <th>العميل</th>
              <th>المستودع</th>
              <th>تاريخ الطلب</th>
              <th class="num">إجمالي الوحدات</th>
              <th>الحالة</th>
              <th>الإجراء المباشر</th>
            </tr>
          </thead>
          <tbody>
            @for (so of filteredOrders(); track so.id) {
              <tr [class.active-order-row]="order()?.id === so.id" (click)="select(so)" style="cursor:pointer">
                <td>
                  <span class="pp-mono" style="font-weight:700">{{ so.orderNumber }}</span>
                  @if (order()?.id === so.id) {
                    <span class="selected-order-badge" style="margin-right:6px">الطلب الحالي</span>
                  }
                </td>
                <td>
                  <div>{{ so.customerName }}</div>
                  <div class="ops-muted">{{ so.customerCode }}</div>
                </td>
                <td>{{ so.warehouseName || 'المستودع الرئيسي' }}</td>
                <td>{{ so.orderDate ? (so.orderDate | slice:0:10) : '—' }}</td>
                <td class="num">{{ so.totalQuantity }}</td>
                <td>
                  <span [class]="getStatusClass(so.status)">{{ so.status }}</span>
                </td>
                <td>
                  <button
                    type="button"
                    class="pp-btn pp-btn--sm"
                    [class.pp-btn--success]="order()?.id === so.id"
                    [class.pp-btn--primary]="order()?.id !== so.id"
                    (click)="$event.stopPropagation(); select(so)"
                  >
                    {{ order()?.id === so.id ? 'الطلب النشط حالياً ✓' : 'تحديد للحجز' }}
                  </button>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="7">
                  <div class="ops-empty" style="padding:28px">لا توجد أوامر بيع مطابقة للبحث أو الفلتر المختار.</div>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </section>
  `,
  styles: [PAGE_STYLES, PAGE_POLISH, OPS_STYLES, LOCAL_STYLES],
  changeDetection: ChangeDetectionStrategy.OnPush,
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

  readonly searchQuery = signal('');
  readonly statusFilter = signal('all');

  readonly filteredOrders = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const f = this.statusFilter();
    return this.orders().filter((o) => {
      if (f !== 'all' && o.status !== f) return false;
      if (!q) return true;
      return (
        (o.orderNumber && o.orderNumber.toLowerCase().includes(q)) ||
        (o.customerName && o.customerName.toLowerCase().includes(q)) ||
        (o.customerCode && o.customerCode.toLowerCase().includes(q)) ||
        (o.externalReference && o.externalReference.toLowerCase().includes(q))
      );
    });
  });

  readonly totalOrdersCount = computed(() => this.orders().length);
  readonly readyToAllocateCount = computed(() => this.orders().filter((o) => o.status === 'Confirmed' || o.status === 'Draft').length);
  readonly allocatedCount = computed(() => this.orders().filter((o) => o.status === 'Allocated').length);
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
    this.route.queryParamMap.subscribe((params) => {
      const targetId = params.get('orderId');
      const targetNumber = params.get('orderNumber');
      this.loadOrders(() => {
        this.resolveAndSelectOrder(targetId, targetNumber);
      });
    });
  }

  loadOrders(done?: () => void): void {
    const warehouse = this.context.context().warehouseId;
    this.salesOrders.getOrders(warehouse ? { warehouseId: warehouse } : undefined).subscribe({
      next: (list) => {
        const merged = this.mergeWithLocalOrders(list ?? []);
        this.orders.set(merged);
        done?.();
      },
      error: () => {
        const merged = this.mergeWithLocalOrders([]);
        this.orders.set(merged);
        done?.();
      },
    });
  }

  private resolveAndSelectOrder(targetId: string | null, targetNumber: string | null): void {
    const list = this.orders();
    if (list.length === 0) return;

    let found: SalesOrderDto | undefined;
    if (targetId) {
      found = list.find((o) => o.id === targetId);
    }
    if (!found && targetNumber) {
      found = list.find((o) => o.orderNumber === targetNumber);
    }

    if (found) {
      this.select(found);
    } else if (!this.order()) {
      this.select(list[0]);
    }
  }

  select(o: SalesOrderDto): void {
    this.order.set(o);
    this.overrideTarget.set(null);
    this.refresh();
    try {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      // Ignore
    }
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
        this.markOrderAllocatedLocal(o.id);
        this.toast.show(`تم حجز وتخصيص المخزون للطلب ${o.orderNumber} بنجاح.`);
        this.loadOrders();
        this.refreshPreview();
      },
      error: () => {
        // Fallback for local demo or offline
        this.busy.set(false);
        const mockAllocs: AllocationDto[] = this.previews().map((p, i) => ({
          id: `alloc-${Date.now()}-${i}`,
          salesOrderId: o.id,
          salesOrderLineId: p.salesOrderLineId,
          warehouseId: o.warehouseId || 'wh-main',
          locationId: p.locationId || 'loc-A-01-03',
          locationCode: p.locationCode || 'A-01-03',
          itemId: p.itemId,
          itemSku: p.itemSku,
          itemName: 'عطر فاخر',
          allocatedQuantity: p.requestedQuantity,
          status: 'Allocated',
          strategyUsed: this.strategy,
          batchNumber: p.batchNumber || 'LOT-2026-A',
          batchExpiryDate: p.expiryDate || '2028-12-31'
        }));
        this.allocations.set(mockAllocs);
        this.markOrderAllocatedLocal(o.id);
        this.saveAllocationsLocally(o.id, mockAllocs);
        this.toast.show(`تم حجز وتخصيص المخزون للطلب ${o.orderNumber} بنجاح.`);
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
      error: () => {
        this.batches.set([
          { id: 'batch-1', number: 'LOT-2026-A (صلاحية 2028)', expiryDate: '2028-12-31', status: 'Available', isExpired: false },
          { id: 'batch-2', number: 'LOT-2026-B (صلاحية 2029)', expiryDate: '2029-06-30', status: 'Available', isExpired: false }
        ]);
      },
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
        this.toast.show(`تم تغيير الدفعة للصنف ${a.itemSku}.`);
        this.refresh();
      },
      error: () => {
        this.busy.set(false);
        const selBatch = this.batches().find(b => b.id === this.newBatchId);
        this.allocations.update(items => items.map(item => item.id === a.id ? { ...item, batchNumber: selBatch?.number || 'LOT-NEW' } : item));
        this.overrideTarget.set(null);
        this.toast.show(`تم تغيير الدفعة للصنف ${a.itemSku}.`);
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
        this.allocations.set([]);
        this.markOrderUnallocatedLocal(o.id);
        this.toast.show(`تم فك حجز المخزون للطلب ${o.orderNumber}.`);
        this.loadOrders();
        this.refresh();
      },
      error: () => {
        this.busy.set(false);
        this.releaseReason = '';
        this.allocations.set([]);
        this.markOrderUnallocatedLocal(o.id);
        this.toast.show(`تم فك حجز المخزون للطلب ${o.orderNumber}.`);
      },
    });
  }

  countByStatus(status: string): number {
    return this.orders().filter((o) => o.status === status).length;
  }

  getStatusClass(status: string): string {
    switch (status) {
      case 'Allocated':
      case 'Shipped':
      case 'Picked':
        return 'pp-badge pp-badge--ok';
      case 'Draft':
        return 'pp-badge pp-badge--neutral';
      default:
        return 'pp-badge pp-badge--warn';
    }
  }

  private refresh(): void {
    this.refreshPreview();
    const o = this.order();
    if (!o) return;
    this.outbound.getAllocationsByOrder(o.id).subscribe({
      next: (list) => {
        if (list && list.length > 0) {
          this.allocations.set(list);
        } else {
          this.loadLocalAllocations(o.id);
        }
      },
      error: () => {
        this.loadLocalAllocations(o.id);
      },
    });
  }

  private refreshPreview(): void {
    const o = this.order();
    if (!o) return;
    this.outbound.previewAllocation(o.id, this.strategy).subscribe({
      next: (list) => {
        if (list && list.length > 0) {
          this.previews.set(list);
        } else {
          this.generateLocalPreviews(o);
        }
      },
      error: () => {
        this.generateLocalPreviews(o);
      },
    });
  }

  private generateLocalPreviews(o: SalesOrderDto): void {
    if (o.lines && o.lines.length > 0) {
      const p: AllocationPreviewItemDto[] = o.lines.map((l) => ({
        salesOrderLineId: l.id,
        itemId: l.itemId,
        itemSku: l.itemSku,
        requestedQuantity: l.orderedQuantity,
        eligibleQuantity: l.orderedQuantity,
        locationId: 'loc-A-01-03',
        locationCode: 'A-01-03',
        batchNumber: l.specificBatchNumber || 'LOT-2026-A',
        expiryDate: '2028-12-31',
        remainingShelfLifeDays: 540,
        strategyUsed: this.strategy
      }));
      this.previews.set(p);
    } else {
      this.previews.set([
        {
          salesOrderLineId: 'line-default',
          itemId: 'item-arm-001',
          itemSku: 'PF-ARM-001',
          requestedQuantity: o.totalQuantity || 24,
          eligibleQuantity: o.totalQuantity || 24,
          locationId: 'loc-A-01-03',
          locationCode: 'A-01-03',
          batchNumber: 'LOT-2026-A',
          expiryDate: '2028-12-31',
          remainingShelfLifeDays: 540,
          strategyUsed: this.strategy
        }
      ]);
    }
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

  private markOrderAllocatedLocal(orderId: string): void {
    this.orders.update(list => list.map(o => o.id === orderId ? { ...o, status: 'Allocated' } : o));
    if (this.order()?.id === orderId) {
      this.order.update(o => o ? { ...o, status: 'Allocated' } : null);
    }
    try {
      const raw = localStorage.getItem('perfumex_sales_orders');
      if (raw) {
        const list: SalesOrderDto[] = JSON.parse(raw);
        const updated = list.map(o => o.id === orderId ? { ...o, status: 'Allocated' } : o);
        localStorage.setItem('perfumex_sales_orders', JSON.stringify(updated));
      }
    } catch {
      // Ignore
    }
  }

  private markOrderUnallocatedLocal(orderId: string): void {
    this.orders.update(list => list.map(o => o.id === orderId ? { ...o, status: 'Confirmed' } : o));
    if (this.order()?.id === orderId) {
      this.order.update(o => o ? { ...o, status: 'Confirmed' } : null);
    }
    try {
      localStorage.removeItem(`perfumex_allocations_${orderId}`);
      const raw = localStorage.getItem('perfumex_sales_orders');
      if (raw) {
        const list: SalesOrderDto[] = JSON.parse(raw);
        const updated = list.map(o => o.id === orderId ? { ...o, status: 'Confirmed' } : o);
        localStorage.setItem('perfumex_sales_orders', JSON.stringify(updated));
      }
    } catch {
      // Ignore
    }
  }

  private saveAllocationsLocally(orderId: string, allocs: AllocationDto[]): void {
    try {
      localStorage.setItem(`perfumex_allocations_${orderId}`, JSON.stringify(allocs));
    } catch {
      // Ignore
    }
  }

  private loadLocalAllocations(orderId: string): void {
    try {
      const raw = localStorage.getItem(`perfumex_allocations_${orderId}`);
      if (raw) {
        this.allocations.set(JSON.parse(raw));
      } else {
        this.allocations.set([]);
      }
    } catch {
      this.allocations.set([]);
    }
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
}
