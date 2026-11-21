import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ConfirmDispatchSupplierReturnRequest, GrnDto, GrnLineDto, InboundService, SupplierReturnDto } from '../services/inbound.service';
import { SearchableSelectComponent } from '../../../shared/forms/searchable-select.component';
import { LookupItem } from '../../../shared/forms/lookup.models';
import { ActiveContextService } from '../../../core/context/active-context.service';
import { ToastService } from '../../../shared/feedback/toast.service';
import { PAGE_STYLES } from '../../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../../shared/ui/page-polish';
import { OPS_STYLES } from '../../../shared/ui/ops-styles';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

type ReturnFilter = 'all' | 'Draft' | 'Approved' | 'Dispatched';

const REASONS: Record<string, string> = {
  DAMAGED_IN_TRANSIT: 'تلف أثناء النقل',
  FAILED_QC: 'فشل الفحص والمطابقة',
  OVER_DELIVERY: 'كمية زائدة عن أمر الشراء',
  SHORT_EXPIRY: 'قرب انتهاء الصلاحية',
};

const LOCAL_STYLES = `
:host { direction: rtl; }
.sr-table td, .sr-table th { text-align: start; }
.sr-table .pp-center { text-align: center; }
.tw-badge { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 600; padding: 3px 10px; border-radius: 999px; white-space: nowrap; }
.tw-badge::before { content: ''; width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
.tw-badge--draft { background: #fffbeb; color: #92400e; }
.tw-badge--approved { background: #eff6ff; color: #1d4ed8; }
.tw-badge--done { background: #ecfdf5; color: #047857; }
.sr-form { display: grid; gap: 14px; padding: 20px; }
.sr-foot { display: flex; justify-content: flex-start; gap: 10px; padding: 14px 20px; border-top: 1px solid #e7e5e4; background: #fafaf9; }
.sr-note { font-size: 12px; color: #78716c; }
.sr-lines { display: grid; gap: 8px; }
.sr-line { display: grid; grid-template-columns: minmax(0, 1.4fr) 110px 120px; gap: 10px; align-items: center; padding: 12px 14px; border: 1px solid #e7e5e4; border-radius: 10px; }
.sr-line--on { border-color: #8a6d3b; background: #faf7f0; }
.sr-line__check { display: flex; gap: 10px; align-items: center; cursor: pointer; }
.sr-line__check input { width: 16px; height: 16px; accent-color: #8a6d3b; }
.sr-grn { display: grid; gap: 8px; max-height: 240px; overflow: auto; }
@media (max-width: 720px) { .sr-line { grid-template-columns: 1fr; } }
`;

@Component({
  selector: 'app-supplier-returns',
  standalone: true,
  imports: [FormsModule, RouterLink, TranslatePipe, SearchableSelectComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [PAGE_STYLES, PAGE_POLISH, OPS_STYLES, LOCAL_STYLES],
  template: `
    <header class="pp-header">
      <div>
        <div class="pp-eyebrow">Inbound · Supplier returns</div>
        <h1 class="pp-title">مرتجعات الموردين</h1>
        <p class="pp-subtitle">طلبات إرجاع البضاعة للموردين: موافقة إدارية، ثم شحن يخصم الرصيد من المخزون.</p>
      </div>
      <div class="pp-actions">
        <button type="button" class="pp-btn pp-btn--primary" (click)="openCreate()">طلب إرجاع جديد</button>
      </div>
    </header>

    <section class="pp-stats">
      <div class="pp-stat">
        <div class="pp-stat__label">إجمالي الطلبات</div>
        <div class="pp-stat__value">{{ returns().length }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">بانتظار الموافقة</div>
        <div class="pp-stat__value pp-stat__value--accent">{{ countOf('Draft') }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">معتمدة وجاهزة للشحن</div>
        <div class="pp-stat__value">{{ countOf('Approved') }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">تم شحنها وخصمها</div>
        <div class="pp-stat__value pp-stat__value--ok">{{ countOf('Dispatched') }}</div>
      </div>
    </section>

    <section class="pp-panel">
      <div class="pp-toolbar">
        <div class="pp-chips">
          @for (f of filters; track f.value) {
            <button type="button" class="pp-chip" [class.pp-chip--active]="filter() === f.value" (click)="filter.set(f.value)">
              {{ f.label }}
            </button>
          }
        </div>
      </div>

      <div class="pp-table-wrap">
        <table class="pp-table sr-table">
          <thead>
            <tr>
              <th>رقم الإرجاع</th>
              <th>المورد</th>
              <th>إذن الاستلام الأصلي</th>
              <th>سبب الإرجاع</th>
              <th>الحالة</th>
              <th class="pp-center">الإجراء</th>
            </tr>
          </thead>
          <tbody>
            @for (r of filtered(); track r.id) {
              <tr>
                <td><span class="pp-code">{{ r.returnNumber }}</span></td>
                <td><div class="pp-strong">{{ r.supplierName || '—' }}</div></td>
                <td><span class="pp-code">{{ r.originalGrnNumber || '—' }}</span></td>
                <td><span class="pp-sub">{{ reasonLabel(r.reasonCode) }}</span></td>
                <td><span [class]="'tw-badge ' + statusTone(r.status)">{{ statusLabel(r.status) }}</span></td>
                <td class="pp-center">
                  <div style="display: flex; gap: 8px; justify-content: center; align-items: center; flex-wrap: wrap;">
                    @if (r.status === 'Draft') {
                      <button type="button" class="pp-btn pp-btn--ghost pp-btn--sm" [disabled]="busyId() === r.id" (click)="approve(r)" title="موافقة إدارية على طلب الإرجاع">موافقة إدارية</button>
                      <button type="button" class="pp-btn pp-btn--sm" [disabled]="true" style="opacity: 0.45; cursor: not-allowed; background: rgba(255, 255, 255, 0.05); color: #94a3b8; border: 1px dashed rgba(255, 255, 255, 0.2);" title="يلزم إتمام الموافقة الإدارية أولاً قبل التسليم">تسليم للمورد</button>
                    } @else if (r.status === 'Approved') {
                      <button type="button" class="pp-btn pp-btn--ghost pp-btn--sm" [disabled]="true" style="color: #34d399; border-color: rgba(16, 185, 129, 0.4); background: rgba(16, 185, 129, 0.1); cursor: default;">تمت الموافقة ✓</button>
                      <button type="button" class="pp-btn pp-btn--primary pp-btn--sm" [disabled]="busyId() === r.id" (click)="openDispatchModal(r)" title="تسليم البضاعة للمورد وخصم المخزون">تسليم للمورد</button>
                    } @else {
                      <span class="pp-sub" style="color: #34d399; font-weight: 600;">تم التسليم والخصم ✓</span>
                    }
                  </div>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="6">
                  <div class="pp-empty">لا توجد طلبات إرجاع في هذا العرض.</div>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </section>

    @if (showDispatchModal() && dispatchingReturn(); as r) {
      <div class="pp-overlay" (click)="closeDispatchModal()">
        <div class="pp-modal" role="dialog" aria-modal="true" style="max-width:720px" (click)="$event.stopPropagation()">
          <div class="pp-modal__head">
            <div>
              <div class="pp-eyebrow">تسليم المرتجع · Supplier Handover</div>
              <h2 class="pp-modal__title">تسليم البضاعة للمورد</h2>
            </div>
            <button type="button" class="pp-icon-btn" aria-label="إغلاق" (click)="closeDispatchModal()">×</button>
          </div>

          <div class="pp-modal__body" style="display:grid; gap:16px; padding:20px 24px">
            <!-- Order Details Card -->
            <div style="background:rgba(255,255,255,0.03); border:1px solid var(--color-border-subtle, #e7e5e4); border-radius:10px; padding:14px 16px">
              <div style="font-weight:700; margin-bottom:10px; font-size:14px">
                بيانات طلب الإرجاع
              </div>
              <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(160px, 1fr)); gap:10px; font-size:13px">
                <div>
                  <span class="ops-muted" style="display:block; font-size:11px">رقم الإرجاع</span>
                  <span class="pp-code" style="font-weight:600">{{ r.returnNumber }}</span>
                </div>
                <div>
                  <span class="ops-muted" style="display:block; font-size:11px">إذن الاستلام الأصلي</span>
                  <span class="pp-code">{{ r.originalGrnNumber || '—' }}</span>
                </div>
                <div>
                  <span class="ops-muted" style="display:block; font-size:11px">سبب الإرجاع</span>
                  <span class="pp-sub">{{ reasonLabel(r.reasonCode) }}</span>
                </div>
                <div>
                  <span class="ops-muted" style="display:block; font-size:11px">المستودع</span>
                  <span>{{ r.warehouseName || 'المستودع الحالي' }}</span>
                </div>
              </div>
              @if (r.notes) {
                <div style="margin-top:10px; font-size:12px; color:#78716c; border-top:1px dashed rgba(255,255,255,0.1); padding-top:8px">
                  <strong>ملاحظات سابقة:</strong> {{ r.notes }}
                </div>
              }
            </div>

            <!-- Items in return order -->
            @if (r.lines && r.lines.length > 0) {
              <div>
                <div style="font-weight:600; font-size:13px; margin-bottom:8px">
                  الأصناف المراد تسليمها ({{ r.lines.length }})
                </div>
                <div style="max-height:180px; overflow-y:auto; border:1px solid var(--color-border-subtle, #e7e5e4); border-radius:8px">
                  <table class="pp-table sr-table" style="font-size:12px; margin:0">
                    <thead>
                      <tr>
                        <th>الصنف</th>
                        <th>التشغيلة</th>
                        <th class="pp-center">الكمية</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (l of r.lines; track l.id) {
                        <tr>
                          <td>
                            <span class="ops-mono" style="display:block; font-size:11px">{{ l.itemSku || '—' }}</span>
                            <span class="pp-strong">{{ l.itemName || 'صنف بدون اسم' }}</span>
                          </td>
                          <td>
                            <span class="pp-sub">{{ l.batchNumber || '—' }}</span>
                          </td>
                          <td class="pp-center">
                            <span class="pp-strong" style="color:#8a6d3b">{{ l.quantity }}</span> {{ l.uomCode || '' }}
                          </td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              </div>
            }

            <!-- Supplier Selection Section -->
            <div style="background:rgba(138,109,59,0.05); border:1px solid rgba(138,109,59,0.25); border-radius:10px; padding:14px 16px; display:grid; gap:12px">
              <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px">
                <div style="font-weight:700; font-size:13px">
                  المورد المستلم للتسليم
                </div>
                <div style="font-size:12px; color:#78716c">
                  المورد الأصلي للطلبية: <strong style="color:var(--color-text, #1c1917)">{{ r.supplierName || '—' }}</strong>
                </div>
              </div>

              <div class="pp-field" style="margin:0">
                <app-searchable-select
                  lookup="suppliers"
                  label="اختر المورد المستلم (افتراضياً مورد الطلبية، أو اكتب للبحث واختيار مورد آخر)"
                  placeholder="ابحث باسم المورد أو كوده..."
                  [allowClear]="false"
                  [ngModel]="dispatchSupplierId()"
                  (ngModelChange)="onDispatchSupplierChange($event)"
                  (picked)="onDispatchSupplierPicked($event)"
                />
              </div>

              @if (dispatchSupplierId() && dispatchSupplierId() !== r.supplierId) {
                <div style="display:flex; align-items:center; gap:8px; font-size:12px; color:#b45309; background:#fffbeb; padding:8px 12px; border-radius:6px; border:1px solid #fef3c7">
                  <span>⚠️</span>
                  <span>تم تغيير المورد إلى مورد بديل عن صاحب الطلبية الأصلي: <strong>{{ dispatchSupplierName() || 'مورد مختار' }}</strong></span>
                </div>
              }

              <div class="pp-field" style="margin:0">
                <label for="sr-dispatch-notes" style="font-size:12px">ملاحظات التسليم (اختياري)</label>
                <input id="sr-dispatch-notes" class="pp-input" [(ngModel)]="dispatchNotes" placeholder="مثال: اسم مندوب المورد، رقم إشعار الاستلام..." />
              </div>
            </div>
          </div>

          <div class="pp-modal__foot" style="display:flex; justify-content:flex-start; gap:10px; padding:14px 24px; border-top:1px solid var(--color-border-subtle, #e7e5e4); background:#fafaf9">
            <button type="button" class="pp-btn pp-btn--primary" [disabled]="busyDispatch() || !dispatchSupplierId()" (click)="confirmDispatchFromModal()">
              {{ busyDispatch() ? 'جارٍ تأكيد التسليم والخصم…' : 'تأكيد التسليم للمورد وخصم المخزون' }}
            </button>
            <button type="button" class="pp-btn pp-btn--ghost" [disabled]="busyDispatch()" (click)="closeDispatchModal()">
              إلغاء
            </button>
          </div>
        </div>
      </div>
    }

    @if (showCreate()) {
      <div class="pp-overlay" (click)="closeCreate()">
        <div class="pp-modal" role="dialog" aria-modal="true" style="max-width:720px" (click)="$event.stopPropagation()">
          <div class="pp-modal__head">
            <div>
              <div class="pp-eyebrow">طلب جديد</div>
              <h2 class="pp-modal__title">إرجاع بضاعة لمورد</h2>
            </div>
            <button type="button" class="pp-icon-btn" aria-label="إغلاق" (click)="closeCreate()">×</button>
          </div>
          <div class="sr-form">
            <div class="pp-field">
              <label for="sr-grn">إذن الاستلام الأصلي</label>
              <select id="sr-grn" class="pp-input" [ngModel]="selectedGrnId" (ngModelChange)="pickGrn($event)">
                <option value="">اختر إذن الاستلام</option>
                @for (g of grns(); track g.id) {
                  <option [value]="g.id">{{ g.grnNumber }} · {{ g.supplierName || 'بدون مورد' }}</option>
                }
              </select>
              <div class="sr-note">المورد والأصناف تُؤخذ من إذن الاستلام المختار.</div>
            </div>

            @if (selectedGrn(); as g) {
              <div class="pp-field">
                <label>الأصناف المراد إرجاعها</label>
                <div class="sr-lines">
                  @for (l of g.lines; track l.id; let i = $index) {
                    <div class="sr-line" [class.sr-line--on]="draftLines[l.id]?.selected">
                      <label class="sr-line__check">
                        <input type="checkbox" [checked]="!!draftLines[l.id]?.selected" (change)="toggleLine(l)" />
                        <span>
                          <span class="ops-mono">{{ l.itemSku || '—' }}</span>
                          <span class="ops-muted" style="display:block">{{ l.itemName }}{{ l.batchNumber ? ' · ' + l.batchNumber : '' }}</span>
                        </span>
                      </label>
                      <input class="pp-input" type="number" min="0" [max]="l.receivedQuantity" step="any" aria-label="الكمية"
                        [disabled]="!draftLines[l.id]?.selected"
                        [ngModel]="draftLines[l.id]?.quantity ?? 0" (ngModelChange)="setQty(l, $event)" />
                      <span class="ops-muted">من {{ l.receivedQuantity }}</span>
                    </div>
                  }
                </div>
              </div>
            }

            <div class="pp-field">
              <label for="sr-reason">سبب الإرجاع</label>
              <select id="sr-reason" class="pp-input" [(ngModel)]="newReasonCode">
                @for (r of reasonOptions; track r.value) {
                  <option [value]="r.value">{{ r.label }}</option>
                }
              </select>
            </div>
            <div class="pp-field">
              <label for="sr-notes">ملاحظات</label>
              <input id="sr-notes" class="pp-input" [(ngModel)]="newNotes" placeholder="اختياري" />
            </div>
          </div>
          <div class="sr-foot">
            <button type="button" class="pp-btn pp-btn--primary" [disabled]="busyCreate()" (click)="saveDraft()">
              {{ busyCreate() ? 'جارٍ الحفظ…' : 'حفظ الطلب' }}
            </button>
            <button type="button" class="pp-btn pp-btn--ghost" (click)="closeCreate()">إلغاء</button>
          </div>
        </div>
      </div>
    }
  `,
})
export class SupplierReturnsComponent implements OnInit {
  private readonly toast = inject(ToastService);
  private readonly inbound = inject(InboundService);
  private readonly context = inject(ActiveContextService);

  readonly returns = signal<SupplierReturnDto[]>([]);
  readonly filter = signal<ReturnFilter>('all');
  readonly showCreate = signal(false);
  readonly busyId = signal<string | null>(null);
  readonly busyCreate = signal(false);
  readonly grns = signal<GrnDto[]>([]);
  readonly showDispatchModal = signal(false);
  readonly dispatchingReturn = signal<SupplierReturnDto | null>(null);
  readonly dispatchSupplierId = signal<string>('');
  readonly dispatchSupplierName = signal<string>('');
  dispatchNotes = '';
  readonly busyDispatch = signal(false);
  readonly selectedGrn = signal<GrnDto | null>(null);

  selectedGrnId = '';
  newReasonCode = 'FAILED_QC';
  newNotes = '';
  draftLines: Record<string, { selected: boolean; quantity: number }> = {};

  readonly filters: { value: ReturnFilter; label: string }[] = [
    { value: 'all', label: 'الكل' },
    { value: 'Draft', label: 'بانتظار الموافقة' },
    { value: 'Approved', label: 'معتمد للشحن' },
    { value: 'Dispatched', label: 'مخصوم' },
  ];

  readonly reasonOptions = Object.entries(REASONS).map(([value, label]) => ({ value, label }));

  readonly filtered = computed(() => {
    const f = this.filter();
    return f === 'all' ? this.returns() : this.returns().filter((r) => r.status === f);
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.inbound.getSupplierReturns().subscribe({
      next: (res) => this.returns.set(res ?? []),
      error: () => {
        this.returns.set([]);
        this.toast.show('تعذر تحميل طلبات الإرجاع.');
      },
    });
  }

  countOf(status: string): number {
    return this.returns().filter((r) => r.status === status).length;
  }

  reasonLabel(code: string): string {
    return REASONS[code] ?? code;
  }

  statusLabel(status: string): string {
    switch (status) {
      case 'Draft': return 'بانتظار الموافقة';
      case 'Approved': return 'معتمد (جاهز للشحن)';
      case 'Dispatched': return 'تم الشحن وخصم الرصيد';
      default: return status;
    }
  }

  statusTone(status: string): string {
    switch (status) {
      case 'Draft': return 'tw-badge--draft';
      case 'Approved': return 'tw-badge--approved';
      case 'Dispatched': return 'tw-badge--done';
      default: return 'tw-badge--draft';
    }
  }

  openCreate(): void {
    this.selectedGrnId = '';
    this.selectedGrn.set(null);
    this.draftLines = {};
    this.newNotes = '';
    this.newReasonCode = 'FAILED_QC';
    this.showCreate.set(true);
    const warehouse = this.context.context().warehouseId;
    if (!warehouse) {
      this.grns.set([]);
      this.toast.show('اختر المستودع أولاً من محدد السياق.');
      return;
    }
    this.inbound.getGrns(warehouse).subscribe({
      next: (list) => this.grns.set((list ?? []).filter((g) => !!g.supplierId)),
      error: () => this.toast.show('تعذر تحميل إذونات الاستلام.'),
    });
  }

  closeCreate(): void {
    this.showCreate.set(false);
  }

  pickGrn(id: string): void {
    this.selectedGrnId = id;
    const g = this.grns().find((x) => x.id === id) ?? null;
    this.selectedGrn.set(g);
    this.draftLines = {};
  }

  toggleLine(l: GrnLineDto): void {
    const cur = this.draftLines[l.id];
    this.draftLines[l.id] = { selected: !cur?.selected, quantity: cur?.quantity || l.receivedQuantity };
  }

  setQty(l: GrnLineDto, value: number): void {
    const cur = this.draftLines[l.id] ?? { selected: true, quantity: 0 };
    this.draftLines[l.id] = { ...cur, quantity: Math.min(Number(value) || 0, l.receivedQuantity) };
  }

  saveDraft(): void {
    const g = this.selectedGrn();
    const warehouse = this.context.context().warehouseId;
    if (!g || !g.supplierId) return this.toast.show('اختر إذن استلام له مورد.');
    if (!warehouse) return this.toast.show('اختر المستودع أولاً.');
    const lines = g.lines
      .filter((l) => this.draftLines[l.id]?.selected)
      .map((l) => ({
        itemId: l.itemId,
        quantity: this.draftLines[l.id].quantity,
        uomId: l.uomId,
        batchId: l.batchId ?? null,
        sourceLocationId: null,
        reason: REASONS[this.newReasonCode] ?? null,
      }))
      .filter((l) => l.quantity > 0);
    if (!lines.length) return this.toast.show('حدد صنفاً واحداً على الأقل بكمية أكبر من صفر.');

    this.busyCreate.set(true);
    this.inbound
      .createSupplierReturn({
        supplierId: g.supplierId,
        warehouseId: warehouse,
        originalGrnId: g.id,
        reasonCode: this.newReasonCode,
        notes: this.newNotes.trim() || null,
        lines,
      })
      .subscribe({
        next: (r) => {
          this.busyCreate.set(false);
          this.showCreate.set(false);
          this.toast.show(`تم إنشاء طلب الإرجاع ${r.returnNumber}.`);
          this.load();
        },
        error: (err) => {
          this.busyCreate.set(false);
          this.toast.show(this.errorMessage(err, 'تعذر حفظ طلب الإرجاع، تحقق من الأصناف والكميات.'));
        },
      });
  }

  approve(r: SupplierReturnDto): void {
    this.busyId.set(r.id);
    this.inbound.approveSupplierReturn(r.id).subscribe({
      next: () => {
        this.busyId.set(null);
        this.toast.show(`تمت الموافقة على ${r.returnNumber}.`);
        this.load();
      },
      error: (err) => {
        this.busyId.set(null);
        this.toast.show(this.errorMessage(err, 'تعذرت الموافقة على الطلب، حاول مرة أخرى.'));
      },
    });
  }

  confirmDispatch(r: SupplierReturnDto): void {
    this.openDispatchModal(r);
  }

  openDispatchModal(r: SupplierReturnDto): void {
    this.dispatchingReturn.set(r);
    this.dispatchSupplierId.set(r.supplierId);
    this.dispatchSupplierName.set(r.supplierName || '');
    this.dispatchNotes = '';
    this.showDispatchModal.set(true);
  }

  closeDispatchModal(): void {
    this.showDispatchModal.set(false);
    this.dispatchingReturn.set(null);
    this.busyDispatch.set(false);
  }

  onDispatchSupplierChange(supplierId: string | null): void {
    this.dispatchSupplierId.set(supplierId ?? '');
  }

  onDispatchSupplierPicked(item: LookupItem | null): void {
    if (item) {
      this.dispatchSupplierName.set(item.name || item.code || '');
    }
  }

  confirmDispatchFromModal(): void {
    const r = this.dispatchingReturn();
    if (!r) return;
    const targetSupplierId = this.dispatchSupplierId() || r.supplierId;
    this.busyDispatch.set(true);
    this.inbound.confirmDispatchSupplierReturn(r.id, {
      supplierId: targetSupplierId,
      notes: this.dispatchNotes.trim() || undefined,
    }).subscribe({
      next: () => {
        this.busyDispatch.set(false);
        this.closeDispatchModal();
        this.toast.show(`تم شحن ${r.returnNumber} للمورد وخصم الرصيد من المخزون.`);
        this.load();
      },
      error: (err) => {
        this.busyDispatch.set(false);
        this.toast.show(this.errorMessage(err, 'تعذر تأكيد الشحن، لم يتغير الرصيد.'));
      },
    });
  }

  private errorMessage(err: any, fallback: string): string {
    const body = err?.error;
    if (typeof body === 'string' && body) return body;
    if (typeof body?.message === 'string' && body.message) return body.message;
    return fallback;
  }
}
