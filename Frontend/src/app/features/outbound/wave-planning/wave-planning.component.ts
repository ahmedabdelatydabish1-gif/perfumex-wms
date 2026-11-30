import { problemOf } from '../../../core/http/api-error';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { SlicePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { OutboundService, WaveDto } from '../services/outbound.service';
import { SalesOrderDto, SalesOrderService } from '../../sales-orders/services/sales-order.service';
import { ToastService } from '../../../shared/feedback/toast.service';
import { ActiveContextService } from '../../../core/context/active-context.service';
import { PAGE_STYLES } from '../../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../../shared/ui/page-polish';
import { OPS_STYLES } from '../../../shared/ui/ops-styles';

// The values mirror the backend enum PickingMethod (1 to 4), not reference data kept in the database.
// TODO(F74): move the labels to translations.ts so Arabic and English show separately.
const METHODS = [ // lint-allow-static
  { value: 1, label: 'أمر فردي (Single order)', note: 'أمر بيع واحد لكل ملتقط. الأنسب للطلبات المستعجلة أو الكبيرة.' },
  { value: 2, label: 'دفعة مجمعة (Batch picking)', note: 'التقاط عدة أوامر معاً في جولة واحدة، ثم فرزها في محطة التعبئة والتغليف.' },
  { value: 3, label: 'تقسيم قطاعات (Zone picking)', note: 'يعمل كل ملتقط في قطاع محدد؛ وتقسم بنود الطلبات المتعددة على القطاعات.' },
  { value: 4, label: 'سلال متعددة (Cluster picking)', note: 'التقاط مباشر في سلال/صناديق عربة الالتقاط، صندوق مستقل لكل أمر في المجموعة.' },
];

const PLANNABLE_STATUSES = ['Confirmed', 'Allocated', 'Draft'];

const LOCAL_STYLES = `
.wv-orders { display: grid; gap: 8px; max-height: 320px; overflow: auto; padding: 2px; }
.wv-order { display: grid; grid-template-columns: 24px minmax(0, 1fr) auto auto; gap: 12px; align-items: center; padding: 12px 14px; border: 1px solid #e7e5e4; border-radius: 10px; background: #fff; font: inherit; color: inherit; text-align: start; cursor: pointer; transition: all .15s ease; }
.wv-order:hover { border-color: #c9b98f; background: #fafaf9; }
.wv-order--on { border-color: #8a6d3b; background: #faf7f0; }
.wv-box { width: 18px; height: 18px; border-radius: 4px; border: 1.5px solid #a8a29e; display: inline-flex; align-items: center; justify-content: center; font-size: 11px; color: #fff; }
.wv-order--on .wv-box { background: #8a6d3b; border-color: #8a6d3b; }
.wv-summary { display: flex; gap: 18px; flex-wrap: wrap; font-size: 13px; color: #57534e; margin-top: 14px; padding: 12px 16px; background: #fafaf9; border-radius: 8px; border: 1px solid #f5f5f4; }
.wv-summary strong { color: #1c1917; font-variant-numeric: tabular-nums; }
.wv-seq { display: inline-flex; width: 26px; height: 26px; align-items: center; justify-content: center; border-radius: 50%; background: #f5f5f4; font-size: 12px; font-weight: 700; color: #57534e; }
.wv-meta-badge { font-size: 11px; padding: 2px 8px; border-radius: 4px; font-weight: 600; }
`;

@Component({
  selector: 'app-wave-planning',
  standalone: true,
  imports: [FormsModule, SlicePipe, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [PAGE_STYLES, PAGE_POLISH, OPS_STYLES, LOCAL_STYLES],
  template: `
    <header class="pp-header">
      <div>
        <div class="pp-eyebrow">العمليات الصادرة · تخطيط موجات الصرف والالتقاط</div>
        <h1 class="pp-title">تخطيط موجات الصرف (Wave Planning)</h1>
        <p class="pp-subtitle">تجميع أوامر البيع المؤكدة والمحجوزة في موجة واحدة، وتحديد طريقة الالتقاط المناسبة، ثم إطلاقها لتوليد مهام الالتقاط.</p>
      </div>
      <div class="pp-actions">
        <button type="button" class="pp-btn pp-btn--ghost" (click)="refreshAll()">تحديث البيانات (Refresh)</button>
        <button type="button" class="pp-btn pp-btn--primary" (click)="planning.set(!planning())">
          {{ planning() ? 'إغلاق المخطط' : '+ إنشاء موجة جديدة (Plan a Wave)' }}
        </button>
      </div>
    </header>

    <section class="pp-stats">
      <div class="pp-stat">
        <div class="pp-stat__label">موجات قيد التخطيط</div>
        <div class="pp-stat__value pp-stat__value--accent">{{ countOf('Planned') }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">موجات مطلقة للالتقاط</div>
        <div class="pp-stat__value pp-stat__value--ok">{{ countOf('Released') }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">إجمالي الأوامر بالموجات</div>
        <div class="pp-stat__value">{{ totalOrders() }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">أوامر جاهزة للتخطيط</div>
        <div class="pp-stat__value pp-stat__value--ok">{{ plannable().length }}</div>
      </div>
    </section>

    <!-- PLANNER MODAL / SECTION -->
    @if (planning()) {
      <section class="ops-work" style="margin-bottom:24px; border: 2px solid #8a6d3b; box-shadow: 0 4px 12px rgba(138,109,59,0.1);">
        <div class="ops-work__head" style="border-bottom: 1px solid #e7e5e4; padding-bottom: 12px;">
          <div>
            <h2 class="ops-work__title" style="font-size:1.3rem; margin:0">مخطط موجات الصرف الجديد (Wave Creator)</h2>
            <div class="ops-muted">حدد طريقة الالتقاط والأوامر لتجميعها في دفعة صرف ذكية</div>
          </div>
          <button type="button" class="pp-btn pp-btn--ghost pp-btn--sm" (click)="planning.set(false)">✕ إغلاق</button>
        </div>

        <!-- 1. METHOD -->
        <div class="ops-section" style="margin-top:16px">
          <div class="ops-section__title">1 · طريقة الالتقاط (Picking Method)</div>
          <div class="ops-select-grid" style="max-height:none;grid-template-columns:repeat(auto-fill,minmax(220px,1fr))">
            @for (m of methods; track m.value) {
              <button type="button" class="ops-pick" [class.ops-pick--active]="method() === m.value" (click)="method.set(m.value)">
                <span style="font-size:13px;font-weight:700">{{ m.label }}</span>
                <span class="ops-muted" style="margin-top:4px;font-size:11px">{{ m.note }}</span>
              </button>
            }
          </div>
        </div>

        <!-- 2. ORDERS SELECTION -->
        <div class="ops-section" style="margin-top:20px">
          <div class="ops-section__title" style="display:flex; justify-content:space-between; align-items:center">
            <span>2 · اختيار أوامر البيع · تم تحديد {{ selectedIds().size }} من أصل {{ plannable().length }}</span>
            <div style="display:flex; gap:8px">
              <button type="button" class="pp-btn pp-btn--ghost pp-btn--sm" (click)="selectAllPlannable()">تحديد الكل</button>
              <button type="button" class="pp-btn pp-btn--ghost pp-btn--sm" (click)="clearSelection()">إلغاء التحديد</button>
            </div>
          </div>
          <div class="wv-orders">
            @for (o of plannable(); track o.id) {
              <button type="button" class="wv-order" [class.wv-order--on]="selectedIds().has(o.id)" (click)="toggleOrder(o.id)">
                <span class="wv-box">{{ selectedIds().has(o.id) ? '✓' : '' }}</span>
                <span>
                  <span class="ops-mono" style="font-weight:700">{{ o.orderNumber }}</span>
                  <span class="ops-muted" style="display:block">{{ o.customerName }} · {{ o.lines ? o.lines.length : 1 }} بنود</span>
                </span>
                <span [class]="o.status === 'Allocated' ? 'pp-badge pp-badge--ok' : 'pp-badge pp-badge--neutral'">{{ o.status }}</span>
                <span class="ops-muted" style="font-weight:700;color:#1c1917">{{ o.totalQuantity }} وحدة</span>
              </button>
            } @empty {
              <div class="ops-empty">لا توجد أوامر بيع مؤكدة أو محجوزة بانتظار التخطيط حالياً.</div>
            }
          </div>
        </div>

        <!-- 3. DETAILS -->
        <div class="ops-section" style="margin-top:20px">
          <div class="ops-section__title">3 · إعدادات وفريق العمل (Wave Details)</div>
          <div class="ops-form">
            <div class="pp-field">
              <label for="wv-team">فريق أو مشغل الالتقاط المكلف</label>
              <input id="wv-team" class="pp-input" [(ngModel)]="team" placeholder="مثال: فريق القطاع A - المناوبة الصباحية" />
            </div>
            <div class="pp-field">
              <label for="wv-prio">مستوى الأولوية</label>
              <select id="wv-prio" class="pp-input" [(ngModel)]="priority">
                <option [ngValue]="1">1 · أولوية قصوى (Highest)</option>
                <option [ngValue]="2">2 · أولوية مرتفعة (High)</option>
                <option [ngValue]="3">3 · أولوية عادية (Normal)</option>
              </select>
            </div>
          </div>
          <div class="wv-summary">
            <span>طريقة الالتقاط: <strong>{{ methodLabel(method()) }}</strong></span>
            <span>الأوامر المحددة: <strong>{{ selectedIds().size }}</strong></span>
            <span>إجمالي الوحدات: <strong>{{ selectedUnits() }} وحدة</strong></span>
          </div>
        </div>

        <div class="ops-foot" style="margin-top:16px">
          <button type="button" class="pp-btn pp-btn--ghost" (click)="planning.set(false)">إلغاء</button>
          <button type="button" class="pp-btn pp-btn--primary" [disabled]="busy() || !selectedIds().size" (click)="createWave()">
            {{ busy() ? 'جاري إنشاء الموجة…' : 'تأكيد إنشاء موجة الصرف (Create Planned Wave)' }}
          </button>
        </div>
      </section>
    }

    <!-- SPLIT VIEW: WAVES QUEUE & WORKSTATION -->
    <div class="ops-split">
      <!-- SIDEBAR QUEUE -->
      <aside class="ops-queue">
        <div class="ops-queue__head">
          <h2 class="ops-queue__title">قائمة موجات الصرف</h2>
          <span class="ops-muted">{{ waves().length }} موجة</span>
        </div>
        @for (w of waves(); track w.id) {
          <button type="button" class="ops-item" [class.ops-item--active]="selected()?.id === w.id" (click)="selected.set(w)">
            <span class="ops-item__main">
              <span class="ops-item__title ops-mono">{{ w.waveNumber }}</span>
              <span class="ops-item__meta">{{ methodLabel(methodValue(w.pickingMethod)) }} · {{ w.totalOrders }} أوامر · {{ w.totalQuantity }} وحدة</span>
            </span>
            <span [class]="w.status === 'Released' ? 'pp-badge pp-badge--ok' : 'pp-badge pp-badge--warn'">{{ w.status }}</span>
          </button>
        } @empty {
          <div class="ops-empty" style="padding:24px">لا توجد موجات بعد. اضغط على «إنشاء موجة جديدة» لتجميع الأوامر.</div>
        }
      </aside>

      <!-- MAIN WORKSTATION -->
      <section class="ops-work">
        @if (selected(); as w) {
          <div class="ops-work__head">
            <div>
              <div class="pp-eyebrow">{{ methodLabel(methodValue(w.pickingMethod)) }} · أولوية {{ w.priority }}</div>
              <h2 class="ops-work__title ops-mono">{{ w.waveNumber }}</h2>
            </div>
            <span [class]="w.status === 'Released' ? 'pp-badge pp-badge--ok' : 'pp-badge pp-badge--warn'">{{ w.status }}</span>
          </div>

          <div class="ops-kpis">
            <div class="ops-kpi"><div class="ops-kpi__label">أوامر البيع</div><div class="ops-kpi__value">{{ w.totalOrders }}</div></div>
            <div class="ops-kpi"><div class="ops-kpi__label">إجمالي البنود</div><div class="ops-kpi__value">{{ w.totalLines }}</div></div>
            <div class="ops-kpi"><div class="ops-kpi__label">الوحدات المطلوبة</div><div class="ops-kpi__value">{{ w.totalQuantity }}</div></div>
            <div class="ops-kpi"><div class="ops-kpi__label">الفريق المكلف</div><div class="ops-kpi__value" style="font-size:14px">{{ w.assignedTeam || 'غير محدد' }}</div></div>
          </div>

          <div class="ops-section" style="margin-top:20px">
            <div class="ops-section__title">أوامر البيع وتسلسل الالتقاط في الموجة (Sequence)</div>
            <div style="display:grid; gap:8px">
              @for (o of w.orders ?? []; track o.id) {
                <div class="wv-order" style="cursor:default">
                  <span class="wv-seq">{{ o.sequenceOrder }}</span>
                  <span>
                    <span class="ops-mono" style="font-weight:700">{{ o.orderNumber }}</span>
                    <span class="ops-muted" style="display:block; font-size:11px">الترتيب في مسار الالتقاط #{{ o.sequenceOrder }}</span>
                  </span>
                  <span [class]="o.status === 'Allocated' ? 'pp-badge pp-badge--ok' : 'pp-badge pp-badge--neutral'">{{ o.status }}</span>
                  <span class="ops-muted" style="font-size:12px">جاهز للتنفيذ</span>
                </div>
              } @empty {
                <div class="ops-empty">لا توجد أوامر مسجلة داخل هذه الموجة.</div>
              }
            </div>
          </div>

          <div class="ops-foot" style="margin-top:24px">
            @if (w.status === 'Planned') {
              <button type="button" class="pp-btn pp-btn--primary" [disabled]="busy()" (click)="release(w)">
                {{ busy() ? 'جاري إطلاق الموجة…' : 'إطلاق الموجة وتوليد مهام الالتقاط (Release and create picking tasks)' }}
              </button>
            } @else {
              <div style="display:flex; justify-content:space-between; align-items:center; width:100%; flex-wrap:wrap; gap:12px">
                <span class="ops-banner ops-banner--ok" style="margin:0">
                  تم إطلاق الموجة بنجاح{{ w.releasedAt ? ' بتاريخ ' + (w.releasedAt | slice: 0 : 16) : '' }}. مهام الالتقاط جاهزة في طابور الالتقاط.
                </span>
                <a class="pp-btn pp-btn--outline" routerLink="/outbound/picking">انتقال لشاشة الالتقاط (Picking) ←</a>
              </div>
            }
          </div>
        } @else {
          <div class="ops-empty" style="padding:48px">
            <h3>اختر إحدى الموجات من القائمة الجانبية لمعاينتها وإطلاق مهام الالتقاط الخاصة بها.</h3>
          </div>
        }
      </section>
    </div>
  `,
})
export class WavePlanningComponent implements OnInit {
  private readonly outbound = inject(OutboundService);
  private readonly salesOrders = inject(SalesOrderService);
  private readonly toast = inject(ToastService);
  private readonly context = inject(ActiveContextService);

  readonly methods = METHODS;
  readonly planning = signal(false);
  readonly busy = signal(false);
  readonly method = signal<number>(2); // Default to Batch
  readonly waves = signal<WaveDto[]>([]);
  readonly orders = signal<SalesOrderDto[]>([]);
  readonly selected = signal<WaveDto | null>(null);
  readonly selectedIds = signal<Set<string>>(new Set());

  team = 'فريق الالتقاط - المناوبة الصباحية';
  priority = 2;

  readonly plannable = computed(() =>
    this.orders().filter((o) => PLANNABLE_STATUSES.includes(o.status))
  );

  readonly selectedUnits = computed(() =>
    this.plannable()
      .filter((o) => this.selectedIds().has(o.id))
      .reduce((n, o) => n + (o.totalQuantity || 0), 0)
  );

  readonly totalOrders = computed(() =>
    this.waves().reduce((n, w) => n + (w.totalOrders || 0), 0)
  );

  ngOnInit(): void {
    this.refreshAll();
  }

  refreshAll(): void {
    this.loadWaves();
    this.loadOrders();
  }

  loadWaves(): void {
    // tasks20 T244: backend only. v1 merged a browser copy and invented demo waves when the list was empty or the call failed.
    const warehouse = this.context.context().warehouseId;
    if (!warehouse) { this.waves.set([]); return; }
    this.outbound.getWaves(warehouse).subscribe({
      next: (list) => { this.waves.set(list ?? []); this.syncSelected(list ?? []); },
      error: (e) => { this.waves.set([]); this.toast.show(problemOf(e).message ?? problemOf(e).code ?? problemOf(e).plainError ?? 'Error'); },
    });
  }

  private syncSelected(list: WaveDto[]): void {
    const cur = this.selected();
    if (cur) {
      const match = list.find((w) => w.id === cur.id);
      this.selected.set(match ?? list[0] ?? null);
    } else if (list.length > 0) {
      this.selected.set(list[0]);
    }
  }

  loadOrders(): void {
    const warehouse = this.context.context().warehouseId;
    this.salesOrders.getOrders(warehouse ? { warehouseId: warehouse } : undefined).subscribe({
      next: (list) => this.orders.set(list ?? []),
      error: (e) => { this.orders.set([]); this.toast.show(problemOf(e).message ?? problemOf(e).code ?? problemOf(e).plainError ?? 'Error'); },
    });
  }

  toggleOrder(id: string): void {
    this.selectedIds.update((set) => {
      const next = new Set(set);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  selectAllPlannable(): void {
    const ids = new Set(this.plannable().map((o) => o.id));
    this.selectedIds.set(ids);
  }

  clearSelection(): void {
    this.selectedIds.set(new Set());
  }

  createWave(): void {
    const warehouse = this.context.context().warehouseId;
    if (!warehouse) return;
    if (!this.selectedIds().size) {
      this.toast.show('يرجى اختيار أمر بيع واحد على الأقل للموجة.');
      return;
    }

    this.busy.set(true);

    const payload = {
      warehouseId: warehouse,
      pickingMethod: this.method(),
      salesOrderIds: [...this.selectedIds()],
      priority: this.priority,
      assignedTeam: this.team.trim() || undefined,
    };

    this.outbound.createWave(payload).subscribe({
      next: (w) => {
        this.busy.set(false);
        this.toast.show(`تم إنشاء موجة الصرف ${w.waveNumber} بنجاح تضم ${w.totalOrders} أوامر.`);
        this.selectedIds.set(new Set());
        this.planning.set(false);
        this.selected.set(w);
        this.refreshAll();
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.show(problemOf(e).message ?? problemOf(e).code ?? problemOf(e).plainError ?? 'Error');
      },
    });
  }

  release(w: WaveDto): void {
    this.busy.set(true);
    this.outbound.releaseWave(w.id).subscribe({
      next: (done) => {
        this.busy.set(false);
        this.toast.show(`تم إطلاق الموجة ${done.waveNumber} بنجاح وتوليد مهام الالتقاط.`);
        this.selected.set(done);
        this.loadWaves();
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.show(problemOf(e).message ?? problemOf(e).code ?? problemOf(e).plainError ?? 'Error');
      },
    });
  }

  countOf(status: string): number {
    return this.waves().filter((w) => w.status === status).length;
  }

  methodValue(label: string | number): number {
    if (typeof label === 'number') return label;
    const key = String(label).toLowerCase().replace(/[^a-z0-9]/g, '');
    const map: Record<string, number> = {
      single: 1, singleorder: 1, '1': 1,
      batch: 2, batchpicking: 2, '2': 2,
      zone: 3, zonepicking: 3, '3': 3,
      cluster: 4, clusterpicking: 4, clustertotebin: 4, '4': 4,
    };
    return map[key] ?? 2;
  }

  methodLabel(value: number): string {
    return METHODS.find((m) => m.value === value)?.label ?? 'دفعة مجمعة (Batch)';
  }






}
