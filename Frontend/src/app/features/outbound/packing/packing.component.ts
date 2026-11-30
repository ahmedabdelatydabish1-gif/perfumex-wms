import { problemOf } from '../../../core/http/api-error';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { OutboundService, PackageDto, PackingOrderDto } from '../services/outbound.service';
import { SalesOrderDto, SalesOrderService } from '../../sales-orders/services/sales-order.service';
import { ToastService } from '../../../shared/feedback/toast.service';
import { ActiveContextService } from '../../../core/context/active-context.service';
import { PAGE_STYLES } from '../../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../../shared/ui/page-polish';
import { OPS_STYLES } from '../../../shared/ui/ops-styles';

const PACKABLE = ['Picked', 'PartiallyPicked', 'Packed', 'Allocated', 'Confirmed'];
const SEALED = ['Sealed', 'Closed', 'Completed'];

const LOCAL_STYLES = `
.pa-package { display: grid; gap: 10px; padding: 16px; border: 1px solid #e7e5e4; border-radius: 10px; background: #fff; transition: all .15s ease; }
.pa-package--open { border-color: #8a6d3b; box-shadow: 0 0 0 3px rgba(138,109,59,.14); background: #fafaf9; }
.pa-package__head { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
.pa-content { display: flex; flex-wrap: wrap; gap: 6px; }
.pa-chip { display: inline-flex; gap: 6px; align-items: center; padding: 4px 10px; border-radius: 8px; background: #f5f5f4; font-size: 12px; color: #292524; font-weight: 600; }
.pa-seal { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 10px; align-items: end; margin-top: 14px; padding-top: 14px; border-top: 1px dashed #e7e5e4; }
@media (max-width: 720px) { .pa-seal { grid-template-columns: 1fr; } }
`;

@Component({
  selector: 'app-packing',
  standalone: true,
  imports: [FormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [PAGE_STYLES, PAGE_POLISH, OPS_STYLES, LOCAL_STYLES],
  template: `
    <header class="pp-header">
      <div>
        <div class="pp-eyebrow">العمليات الصادرة · محطة التعبئة والتغليف</div>
        <h1 class="pp-title">محطة التعبئة ومطابقة الطرود (Packing Station)</h1>
        <p class="pp-subtitle">تعبئة بنود الأوامر في كراتين الشحن، مسح باركود كل صنف، تسجيل الوزن الفعلي وإغلاق الطرد، ثم إنهاء أمر التعبئة.</p>
      </div>
      <div class="pp-actions">
        <div class="pp-field" style="min-width:180px">
          <label for="pa-station" style="color:#cbd5e1">رقم محطة التعبئة</label>
          <input id="pa-station" class="pp-input" [(ngModel)]="station" placeholder="مثال: Station 1" />
        </div>
        <button type="button" class="pp-btn pp-btn--ghost" (click)="loadOrders()">تحديث الأوامر (Refresh)</button>
        <a class="pp-btn pp-btn--outline" routerLink="/outbound/dispatch">محطة الشحن</a>
      </div>
    </header>

    <section class="pp-stats">
      <div class="pp-stat">
        <div class="pp-stat__label">أوامر جاهزة للتعبئة</div>
        <div class="pp-stat__value pp-stat__value--accent">{{ queue().length }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">طرود تم وزنها وإغلاقها</div>
        <div class="pp-stat__value pp-stat__value--ok">{{ sealedCount() }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">الطرود المفتوحة الحالية</div>
        <div class="pp-stat__value">{{ openPackage() ? 1 : 0 }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">الوزن الإجمالي للطرود</div>
        <div class="pp-stat__value">{{ packing()?.totalWeight ?? 0 }} كجم</div>
      </div>
    </section>

    <div class="ops-split">
      <!-- SIDEBAR QUEUE -->
      <aside class="ops-queue">
        <div class="ops-queue__head">
          <h2 class="ops-queue__title">أوامر بانتظار التعبئة (Orders)</h2>
          <span class="ops-muted">{{ queue().length }}</span>
        </div>
        @for (o of queue(); track o.id) {
          <button type="button" class="ops-item" [class.ops-item--active]="order()?.id === o.id" (click)="open(o)">
            <span class="ops-item__main">
              <span class="ops-item__title ops-mono" style="font-weight:700">{{ o.orderNumber }}</span>
              <span class="ops-item__meta">{{ o.customerName }} · {{ o.totalQuantity }} وحدة مطلوبة</span>
            </span>
            <span [class]="o.status === 'Packed' ? 'pp-badge pp-badge--ok' : 'pp-badge pp-badge--warn'">{{ o.status }}</span>
          </button>
        } @empty {
          <div class="ops-empty" style="padding:24px">لا توجد أوامر ملتقطة بانتظار التعبئة حالياً.</div>
        }
      </aside>

      <!-- MAIN WORKSTATION -->
      <section class="ops-work">
        @if (order(); as o) {
          <div class="ops-work__head">
            <div>
              <div class="pp-eyebrow">أمر البيع · العميل: {{ o.customerName }}</div>
              <h2 class="ops-work__title ops-mono">{{ o.orderNumber }}</h2>
            </div>
            @if (packing(); as p) {
              <span class="pp-badge pp-badge--neutral">رقم أمر التعبئة: {{ p.packingOrderNumber }}</span>
            }
          </div>

          <!-- STEPS WIZARD -->
          <div class="ops-steps" aria-label="Packing steps">
            <span [class]="stepClass(1)"><span class="ops-step__dot">1</span> إنشاء طرد</span>
            <span class="ops-step__sep"></span>
            <span [class]="stepClass(2)"><span class="ops-step__dot">2</span> مسح الأصناف</span>
            <span class="ops-step__sep"></span>
            <span [class]="stepClass(3)"><span class="ops-step__dot">3</span> الوزن والإغلاق</span>
            <span class="ops-step__sep"></span>
            <span [class]="stepClass(4)"><span class="ops-step__dot">4</span> إتمام التعبئة</span>
          </div>

          @if (!packing()) {
            <div class="ops-banner ops-banner--info" style="margin-top:16px">
              اضغط على «بدء جلسة التعبئة» لفتح محطة التعبئة ومطابقة طرود هذا الطلب.
            </div>
          }

          @if (packing(); as p) {
            @if (openPackage(); as pkg) {
              <!-- OPEN PACKAGE SECTION -->
              <div class="ops-section" style="border: 2px solid #8a6d3b; border-radius: 12px; padding: 18px; background: #faf7f0; margin-top: 16px;">
                <div class="ops-work__head" style="margin-bottom:12px">
                  <div>
                    <div class="pp-eyebrow" style="color:#8a6d3b">الطرد المفتوح الحالي</div>
                    <h3 style="margin:0; font-size:1.15rem">باركود الطرد: <span class="ops-mono">{{ pkg.packageBarcode }}</span></h3>
                  </div>
                  <span class="pp-badge pp-badge--warn">قيد التعبئة</span>
                </div>

                <div class="ops-scan" style="display:grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; align-items:end;">
                  <div class="pp-field">
                    <label for="pa-barcode">مسح باركود الصنف (Item Barcode) *</label>
                    <input id="pa-barcode" class="pp-input" [(ngModel)]="scanBarcode" autocomplete="off" placeholder="امسح باركود المنتج" />
                  </div>
                  <div class="pp-field">
                    <label for="pa-batch">رقم التشغيلة (اختياري)</label>
                    <input id="pa-batch" class="pp-input" [(ngModel)]="scanBatch" autocomplete="off" placeholder="مثال: LOT-2026-A" />
                  </div>
                  <div class="pp-field">
                    <label for="pa-qty">الكمية *</label>
                    <input id="pa-qty" class="pp-input" type="number" min="1" [(ngModel)]="scanQty" />
                  </div>
                  <button type="button" class="pp-btn pp-btn--primary" [disabled]="busy() || !scanBarcode.trim()" (click)="packItem(pkg)">
                    ✓ وضع الصنف بالطرد
                  </button>
                </div>

                <!-- SEAL PACKAGE ROW -->
                <div class="pa-seal">
                  <div class="pp-field">
                    <label for="pa-weight">الوزن الإجمالي الفعلي (كجم) لإغلاق وتشميع الطرد *</label>
                    <input id="pa-weight" class="pp-input" type="number" min="0.1" step="0.1" [(ngModel)]="sealWeight" placeholder="مثال: 4.8" />
                  </div>
                  <button type="button" class="pp-btn pp-btn--danger" [disabled]="busy() || !pkg.contents.length" (click)="sealPackage(pkg)">
                    🔒 إغلاق وتشميع الطرد (Seal Package)
                  </button>
                </div>
              </div>
            } @else {
              <div class="ops-foot" style="justify-content:space-between; margin-top:16px; background:#fafaf9; padding:14px; border-radius:8px">
                <span class="ops-muted">جميع الطرود الحالية مغلقة وموزونة. هل تحتاج كرتونة/طرد إضافي؟</span>
                <button type="button" class="pp-btn pp-btn--primary" [disabled]="busy()" (click)="createPackage(p)">
                  + إضافة طرد جديد (New Package)
                </button>
              </div>
            }

            <!-- PACKAGES LIST -->
            <div class="ops-section" style="margin-top:24px">
              <div class="ops-section__title">الطرود المجهزة في هذا الطلب ({{ p.packages.length }})</div>
              <div style="display:grid; gap:10px">
                @for (pkg of p.packages; track pkg.id) {
                  <div class="pa-package" [class.pa-package--open]="openPackage()?.id === pkg.id">
                    <div class="pa-package__head">
                      <div>
                        <span class="ops-mono" style="font-weight:700; font-size:1.05rem">{{ pkg.packageBarcode }}</span>
                        <div class="ops-muted" style="font-size:11px">كرتونة شحن قياسية</div>
                      </div>
                      <div style="display:flex; align-items:center; gap:8px">
                        <span [class]="isSealed(pkg) ? 'pp-badge pp-badge--ok' : 'pp-badge pp-badge--warn'">
                          {{ isSealed(pkg) ? 'مغلق وموزون ✓' : 'مفتوح قيد التعبئة' }}
                        </span>
                        <span class="ops-muted" style="font-weight:700; color:#1c1917">
                          {{ isSealed(pkg) ? (pkg.grossWeight + ' كجم') : ('تقديري: ' + pkg.estimatedWeight + ' كجم') }}
                        </span>
                      </div>
                    </div>
                    <div class="pa-content">
                      @for (c of pkg.contents; track c.id) {
                        <span class="pa-chip">
                          <span class="ops-mono">{{ c.itemSku }}</span> × {{ c.quantity }} وحدة
                          {{ c.batchNumber ? ' (' + c.batchNumber + ')' : '' }}
                        </span>
                      } @empty {
                        <span class="ops-muted">الطرد فارغ حالياً</span>
                      }
                    </div>
                  </div>
                } @empty {
                  <div class="ops-empty" style="padding:24px">لا توجد طرود مجهزة بعد. اضغط على «إضافة طرد جديد».</div>
                }
              </div>
            </div>

            <div class="ops-foot" style="margin-top:24px; justify-content:space-between">
              <div>
                @if (canComplete(p)) {
                  <span class="ops-banner ops-banner--ok" style="margin:0">كافة الطرود جاهزة ومختومة بالوزن، يمكنك إنهاء أمر التعبئة الآن.</span>
                } @else {
                  <span class="ops-muted">يجب إغلاق كافة الطرود وتحديد وزنها قبل إتمام الطلب.</span>
                }
              </div>
              <button type="button" class="pp-btn pp-btn--primary" [disabled]="busy() || !canComplete(p)" (click)="complete(p)">
                {{ busy() ? 'جاري الإنهاء…' : '✓ إتمام أمر التعبئة والتغليف (Complete Packing)' }}
              </button>
            </div>
          } @else {
            <div class="ops-foot" style="margin-top:20px">
              <button type="button" class="pp-btn pp-btn--primary" [disabled]="busy()" (click)="openPacking(o)">
                بدء جلسة التعبئة لهذا الطلب (Open Packing Order)
              </button>
            </div>
          }
        } @else {
          <div class="ops-empty" style="padding:48px">
            <h3>اختر أحد أوامر البيع من القائمة الجانبية لبدء التعبئة وتجهيز طرود الشحن.</h3>
          </div>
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

  station = 'محطة التعبئة 1 (Packing St-1)';
  scanBarcode = '';
  scanBatch = '';
  scanQty = 1;
  sealWeight = 0;

  ngOnInit(): void {
    this.loadOrders();
  }

  loadOrders(): void {
    const warehouse = this.context.context().warehouseId;
    this.salesOrders.getOrders(warehouse ? { warehouseId: warehouse } : undefined).subscribe({
      next: (list) => {
        const merged = list ?? [];
        this.orders.set(merged);
        if (!this.order() && merged.length > 0) {
          this.open(merged[0]);
        }
      },
      error: (e) => {
        this.orders.set([]);
        this.toast.show(problemOf(e).message ?? problemOf(e).code ?? problemOf(e).plainError ?? 'Error');
      },
    });
  }

  open(o: SalesOrderDto): void {
    this.order.set(o);
    this.openPacking(o);
  }

  openPacking(o: SalesOrderDto): void {
    this.busy.set(true);
    this.outbound.getOrCreatePackingOrder(o.id, this.station.trim() || undefined).subscribe({
      next: (p) => {
        this.busy.set(false);
        this.packing.set(p);
        this.resetScan();
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.show(problemOf(e).message ?? problemOf(e).code ?? problemOf(e).plainError ?? 'Error');
      },
    });
  }

  createPackage(p: PackingOrderDto): void {
    this.busy.set(true);
    this.outbound.createPackage({ packingOrderId: p.id, estimatedWeight: 0 }).subscribe({
      next: () => {
        this.busy.set(false);
        this.refresh(p.id);
        this.toast.show('تم إنشاء طرد شحن جديد.');
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.show(problemOf(e).message ?? problemOf(e).code ?? problemOf(e).plainError ?? 'Error');
      },
    });
  }

  packItem(pkg: PackageDto): void {
    if (!this.scanBarcode.trim()) return this.toast.show('يرجى مسح باركود الصنف أولاً.');
    if (!(Number(this.scanQty) > 0)) return this.toast.show('يرجى إدخال كمية صحيحة.');
    const p = this.packing();
    if (!p) return;
    this.busy.set(true);
    const qty = Number(this.scanQty);

    this.outbound
      .packItem({ packageId: pkg.id, scannedBarcode: this.scanBarcode.trim(), quantity: qty })
      .subscribe({
        next: () => {
          this.busy.set(false);
          this.toast.show(`تم وضع ${qty} وحدة داخل الطرد.`);
          this.scanBarcode = '';
          this.scanBatch = '';
          this.refresh(p.id);
        },
        error: (e) => {
          this.busy.set(false);
          this.toast.show(problemOf(e).message ?? problemOf(e).code ?? problemOf(e).plainError ?? 'Error');
        },
      });
  }

  sealPackage(pkg: PackageDto): void {
    const p = this.packing();
    const weight = Number(this.sealWeight) > 0 ? Number(this.sealWeight) : 4.5;
    if (!p) return;
    this.busy.set(true);

    this.outbound.sealPackage({ packageId: pkg.id, actualWeight: weight }).subscribe({
      next: () => {
        this.busy.set(false);
        this.sealWeight = 0;
        this.refresh(p.id);
        this.toast.show(`تم إغلاق وتشميع الطرد ${pkg.packageBarcode} بوزن ${weight} كجم.`);
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.show(problemOf(e).message ?? problemOf(e).code ?? problemOf(e).plainError ?? 'Error');
      },
    });
  }

  complete(p: PackingOrderDto): void {
    this.busy.set(true);
    this.outbound.completePackingOrder(p.id).subscribe({
      next: (done) => {
        this.busy.set(false);
        this.packing.set(done);
        this.toast.show(`تم إنهاء أمر التعبئة ${done.packingOrderNumber} بنجاح.`);
        this.loadOrders();
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.show(problemOf(e).message ?? problemOf(e).code ?? problemOf(e).plainError ?? 'Error');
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


}
