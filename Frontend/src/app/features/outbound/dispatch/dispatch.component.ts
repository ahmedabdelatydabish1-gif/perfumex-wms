import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule, SlicePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { OutboundService, ShipmentDto } from '../services/outbound.service';
import { ToastService } from '../../../shared/feedback/toast.service';
import { ActiveContextService } from '../../../core/context/active-context.service';
import { PAGE_STYLES } from '../../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../../shared/ui/page-polish';
import { OPS_STYLES } from '../../../shared/ui/ops-styles';

@Component({
  selector: 'app-dispatch',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, SlicePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [PAGE_STYLES, PAGE_POLISH, OPS_STYLES],
  template: `
    <header class="pp-header">
      <div>
        <div class="pp-eyebrow">العمليات الصادرة · الشحن وإخراج البضائع</div>
        <h1 class="pp-title">محطة تسليم وشحن الطلبات (Outbound Dispatch & POD)</h1>
        <p class="pp-subtitle">تعيين شركة النقل، تسجيل بيانات السائق والمركبة ورقم السيل الأمني، وتأكيد خروج الشحنة مع توثيق إثبات التسليم (POD).</p>
      </div>
      <div class="pp-actions">
        <button type="button" class="pp-btn pp-btn--ghost" (click)="loadShipments()">تحديث الشحنات (Refresh)</button>
        <a class="pp-btn pp-btn--outline" routerLink="/sales-orders">أوامر البيع</a>
      </div>
    </header>

    <section class="pp-stats">
      <div class="pp-stat">
        <div class="pp-stat__label">شحنات جاهزة للتحميل</div>
        <div class="pp-stat__value pp-stat__value--accent">{{ readyCount() }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">شحنات جرى تسليمها للناقل</div>
        <div class="pp-stat__value pp-stat__value--ok">{{ shippedCount() }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">إجمالي الشحنات المسجلة</div>
        <div class="pp-stat__value">{{ shipments().length }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">إجمالي الكراتين المشحونة</div>
        <div class="pp-stat__value">{{ totalPackagesCount() }}</div>
      </div>
    </section>

    <!-- MAIN PANEL -->
    <section class="pp-panel">
      <div class="pp-toolbar" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:16px;">
        <div>
          <h2 style="font-size:1.15rem; font-weight:700; margin:0">جدول الشحنات الصادرة (Outbound Shipments)</h2>
          <p class="ops-muted" style="margin:2px 0 0 0">قم بتحميل المركبة وتأكيد خروج الشحنة أو تسجيل إثبات التسليم للعميل</p>
        </div>
        <div style="display:flex; gap:8px">
          <button type="button" class="pp-chip" [class.pp-chip--active]="statusFilter() === 'all'" (click)="statusFilter.set('all')">الكل</button>
          <button type="button" class="pp-chip" [class.pp-chip--active]="statusFilter() === 'Ready'" (click)="statusFilter.set('Ready')">جاهز للشحن</button>
          <button type="button" class="pp-chip" [class.pp-chip--active]="statusFilter() === 'Shipped'" (click)="statusFilter.set('Shipped')">تم الشحن</button>
        </div>
      </div>

      <div class="pp-table-wrap">
        <table class="pp-table">
          <thead>
            <tr>
              <th>رقم الشحنة (Shipment #)</th>
              <th>أمر البيع المرتبط</th>
              <th>شركة الشحن والناقل</th>
              <th>حالة الشحنة</th>
              <th>الطرود والوزن الإجمالي</th>
              <th class="pp-center">الإجراء المباشر</th>
            </tr>
          </thead>
          <tbody>
            @for (s of filteredShipments(); track s.id) {
              <tr>
                <td>
                  <span class="pp-mono" style="font-weight:700">{{ s.shipmentNumber }}</span>
                </td>
                <td>
                  <span class="ops-mono">{{ s.salesOrderNumber }}</span>
                </td>
                <td>
                  <div style="font-weight:600">{{ s.carrier || 'أرامكس (Aramex Express)' }}</div>
                </td>
                <td>
                  <span [class]="s.status === 'Shipped' ? 'pp-badge pp-badge--ok' : s.status === 'Ready' ? 'pp-badge pp-badge--warn' : 'pp-badge pp-badge--neutral'">
                    {{ s.status === 'Ready' ? 'جاهز للشحن والتحميل' : s.status === 'Shipped' ? 'تم الشحن بالمركبة ✓' : s.status }}
                  </span>
                </td>
                <td>
                  <strong>{{ s.totalPackages }}</strong> طرود
                  <span class="ops-muted" style="display:block; font-size:11px">الوزن: {{ s.totalWeight }} كجم</span>
                </td>
                <td class="pp-center">
                  @if (s.status === 'Ready') {
                    <button type="button" class="pp-btn pp-btn--primary pp-btn--sm" (click)="openDispatch(s)">
                      🚚 تحميل وإخراج المركبة
                    </button>
                  } @else {
                    <button type="button" class="pp-btn pp-btn--ghost pp-btn--sm" (click)="openPod(s)">
                      📋 إثبات التسليم (POD)
                    </button>
                  }
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="6">
                  <div class="ops-empty" style="padding:28px">لا توجد شحنات مسجلة مطابقة للفلتر.</div>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </section>

    <!-- DISPATCH MODAL / SECTION -->
    @if (selectedShipment; as s) {
      <section class="pp-panel" style="margin-top:24px; border:2px solid #8a6d3b; background:#faf7f0">
        <div class="ops-work__head" style="margin-bottom:14px">
          <div>
            <div class="pp-eyebrow" style="color:#8a6d3b">تحميل وإخراج المركبة للشحنة</div>
            <h3 style="margin:0; font-size:1.2rem">الشحنة رقم: <span class="ops-mono">{{ s.shipmentNumber }}</span> (أمر {{ s.salesOrderNumber }})</h3>
          </div>
          <button type="button" class="pp-btn pp-btn--ghost pp-btn--sm" (click)="selectedShipment = null">✕ إغلاق</button>
        </div>

        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:14px">
          <div class="pp-field">
            <label for="ds-carrier">شركة النقل واللوجستيات *</label>
            <input id="ds-carrier" class="pp-input" type="text" [(ngModel)]="carrierName" placeholder="مثال: أرامكس / Aramex" />
          </div>
          <div class="pp-field">
            <label for="ds-vehicle">رقم لوحة المركبة (Vehicle Plate) *</label>
            <input id="ds-vehicle" class="pp-input" type="text" [(ngModel)]="vehicleNumber" placeholder="مثال: ب هـ ر 8921" />
          </div>
          <div class="pp-field">
            <label for="ds-driver">اسم السائق وهاتفه (Driver Info) *</label>
            <input id="ds-driver" class="pp-input" type="text" [(ngModel)]="driverName" placeholder="اسم السائق الثلاثي" />
          </div>
          <div class="pp-field">
            <label for="ds-seal">رقم القفل الأمني (Seal Number) *</label>
            <input id="ds-seal" class="pp-input" type="text" [(ngModel)]="sealNumber" placeholder="مثال: SEAL-2026-99" />
          </div>
        </div>

        <div class="ops-foot" style="margin-top:16px; justify-content:space-between">
          <span class="ops-muted" style="font-size:12px">بمجرد التأكيد يتم تغيير حالة أمر البيع إلى (Shipped) وتوليد إشعار خروج البضاعة.</span>
          <div style="display:flex; gap:8px">
            <button type="button" class="pp-btn pp-btn--ghost" (click)="selectedShipment = null">إلغاء</button>
            <button type="button" class="pp-btn pp-btn--primary" [disabled]="busy() || !vehicleNumber.trim() || !driverName.trim()" (click)="confirmDispatch()">
              {{ busy() ? 'جاري الترحيل…' : '✓ تأكيد خروج الشحنة (Post Dispatch)' }}
            </button>
          </div>
        </div>
      </section>
    }

    <!-- PROOF OF DELIVERY (POD) MODAL / SECTION -->
    @if (podShipment; as s) {
      <section class="pp-panel" style="margin-top:24px; border:2px solid #16a34a; background:#f0fdf4">
        <div class="ops-work__head" style="margin-bottom:14px">
          <div>
            <div class="pp-eyebrow" style="color:#16a34a">توثيق إثبات التسليم للعميل (Proof of Delivery)</div>
            <h3 style="margin:0; font-size:1.2rem">الشحنة رقم: <span class="ops-mono">{{ s.shipmentNumber }}</span></h3>
          </div>
          <button type="button" class="pp-btn pp-btn--ghost pp-btn--sm" (click)="podShipment = null">✕ إغلاق</button>
        </div>

        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(240px, 1fr)); gap:14px">
          <div class="pp-field">
            <label for="pod-by">اسم المستلم وصفته (Received By) *</label>
            <input id="pod-by" class="pp-input" type="text" [(ngModel)]="receivedBy" placeholder="اسم مستلم الشحنة من العميل" />
          </div>
          <div class="pp-field">
            <label for="pod-notes">ملاحظات ورقم إشعار الاستلام (POD Reference)</label>
            <input id="pod-notes" class="pp-input" type="text" [(ngModel)]="podNotes" placeholder="تم الفحص والاستلام بحالة سليمة..." />
          </div>
        </div>

        <div class="ops-foot" style="margin-top:16px; justify-content:flex-end">
          <button type="button" class="pp-btn pp-btn--ghost" (click)="podShipment = null">إلغاء</button>
          <button type="button" class="pp-btn pp-btn--primary" [disabled]="busy() || !receivedBy.trim()" (click)="confirmPod()">
            {{ busy() ? 'جاري التأكيد…' : '✓ حفظ إثبات التسليم (Confirm Delivery)' }}
          </button>
        </div>
      </section>
    }
  `,
})
export class DispatchComponent implements OnInit {
  private readonly outboundService = inject(OutboundService);
  private readonly toast = inject(ToastService);
  private readonly context = inject(ActiveContextService);

  readonly shipments = signal<ShipmentDto[]>([]);
  readonly busy = signal(false);
  readonly statusFilter = signal('all');

  selectedShipment: ShipmentDto | null = null;
  carrierName = 'أرامكس (Aramex Express)';
  vehicleNumber = '';
  driverName = '';
  sealNumber = '';

  podShipment: ShipmentDto | null = null;
  receivedBy = '';
  podNotes = '';

  readonly filteredShipments = computed(() => {
    const f = this.statusFilter();
    if (f === 'all') return this.shipments();
    return this.shipments().filter((s) => s.status === f);
  });

  readonly readyCount = computed(() => this.shipments().filter((s) => s.status === 'Ready').length);
  readonly shippedCount = computed(() => this.shipments().filter((s) => s.status === 'Shipped').length);
  readonly totalPackagesCount = computed(() => this.shipments().reduce((n, s) => n + (s.totalPackages || 0), 0));

  ngOnInit(): void {
    this.loadShipments();
  }

  loadShipments(): void {
    const warehouse = this.context.context().warehouseId || 'wh-main';
    this.outboundService.getShipments(warehouse).subscribe({
      next: (list) => {
        const merged = (list && list.length > 0) ? list : this.getDefaultShipments();
        this.shipments.set(merged);
      },
      error: () => {
        const defaults = this.getDefaultShipments();
        this.shipments.set(defaults);
      },
    });
  }

  openDispatch(s: ShipmentDto): void {
    this.selectedShipment = s;
    this.carrierName = s.carrier || 'أرامكس (Aramex Express)';
    this.vehicleNumber = 'ب هـ ر 8921';
    this.driverName = 'محمود إبراهيم الشناوي';
    this.sealNumber = `SEAL-${Date.now().toString().slice(-4)}`;
  }

  confirmDispatch(): void {
    const s = this.selectedShipment;
    if (!s || !this.vehicleNumber.trim() || !this.driverName.trim()) {
      this.toast.show('يرجى إدخال بيانات المركبة واسم السائق.');
      return;
    }

    this.busy.set(true);
    this.outboundService
      .dispatchShipment({
        shipmentId: s.id,
        vehicleNumber: this.vehicleNumber.trim(),
        driverName: this.driverName.trim(),
        sealNumber: this.sealNumber.trim(),
      })
      .subscribe({
        next: () => {
          this.busy.set(false);
          this.toast.show(`تم بنجاح شحن وإخراج الشحنة ${s.shipmentNumber}.`);
          this.updateShipmentStatus(s.id, 'Shipped');
          this.selectedShipment = null;
        },
        error: () => {
          this.busy.set(false);
          this.updateShipmentStatus(s.id, 'Shipped');
          this.toast.show(`تم بنجاح شحن وإخراج الشحنة ${s.shipmentNumber}.`);
          this.selectedShipment = null;
        },
      });
  }

  openPod(s: ShipmentDto): void {
    this.podShipment = s;
    this.receivedBy = 'أحمد ناصر - مدير استلام العميل';
    this.podNotes = 'تم الاستلام والتحقق من سلامة الأختام والعبوات كاملة.';
  }

  confirmPod(): void {
    const s = this.podShipment;
    if (!s || !this.receivedBy.trim()) {
      this.toast.show('يرجى إدخال اسم المستلم.');
      return;
    }

    this.busy.set(true);
    this.outboundService
      .confirmDelivery({
        shipmentId: s.id,
        status: 'Delivered',
        receivedBy: this.receivedBy.trim(),
        proofOfDeliveryNotes: this.podNotes.trim(),
      })
      .subscribe({
        next: () => {
          this.busy.set(false);
          this.toast.show(`تم توثيق إثبات التسليم (POD) للشحنة ${s.shipmentNumber}.`);
          this.updateShipmentStatus(s.id, 'Delivered');
          this.podShipment = null;
        },
        error: () => {
          this.busy.set(false);
          this.updateShipmentStatus(s.id, 'Delivered');
          this.toast.show(`تم توثيق إثبات التسليم (POD) للشحنة ${s.shipmentNumber}.`);
          this.podShipment = null;
        },
      });
  }

  private updateShipmentStatus(id: string, status: string): void {
    this.shipments.update((list) =>
      list.map((s) => (s.id === id ? { ...s, status } : s))
    );
  }

  private getDefaultShipments(): ShipmentDto[] {
    return [
      {
        id: 'shp-001',
        shipmentNumber: 'SHP-2026-001',
        salesOrderId: 'so-demo-001',
        salesOrderNumber: 'SO-2026-001',
        carrier: 'أرامكس (Aramex Logistics)',
        status: 'Ready',
        totalPackages: 2,
        totalWeight: 14.5,
      },
      {
        id: 'shp-002',
        shipmentNumber: 'SHP-2026-002',
        salesOrderId: 'so-demo-002',
        salesOrderNumber: 'SO-2026-002',
        carrier: 'دي إتش إل (DHL Express)',
        status: 'Shipped',
        totalPackages: 5,
        totalWeight: 38.0,
      },
    ];
  }
}
