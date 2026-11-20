import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { InboundService, SupplierReturnDto } from '../services/inbound.service';
import { ToastService } from '../../../shared/feedback/toast.service';
import { PAGE_STYLES } from '../../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../../shared/ui/page-polish';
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
`;

@Component({
  selector: 'app-supplier-returns',
  standalone: true,
  imports: [FormsModule, RouterLink, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [PAGE_STYLES, PAGE_POLISH, LOCAL_STYLES],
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
                  @switch (r.status) {
                    @case ('Draft') {
                      <button type="button" class="pp-btn pp-btn--ghost pp-btn--sm" [disabled]="busyId() === r.id" (click)="approve(r)">موافقة إدارية</button>
                    }
                    @case ('Approved') {
                      <button type="button" class="pp-btn pp-btn--primary pp-btn--sm" [disabled]="busyId() === r.id" (click)="confirmDispatch(r)">تأكيد الشحن والخصم</button>
                    }
                    @default {
                      <span class="pp-sub">مكتمل ومخصوم</span>
                    }
                  }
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

    @if (showCreate()) {
      <div class="pp-overlay" (click)="showCreate.set(false)">
        <div class="pp-modal" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
          <div class="pp-modal__head">
            <div>
              <div class="pp-eyebrow">طلب جديد</div>
              <h2 class="pp-modal__title">إرجاع بضاعة لمورد</h2>
            </div>
            <button type="button" class="pp-icon-btn" aria-label="إغلاق" (click)="showCreate.set(false)">×</button>
          </div>
          <div class="sr-form">
            <div class="pp-field">
              <label for="sr-supplier">اسم المورد</label>
              <input id="sr-supplier" class="pp-input" [(ngModel)]="newSupplierName" placeholder="مثال: لافندر الشرق للتجارة" />
            </div>
            <div class="pp-field">
              <label for="sr-grn">رقم إذن الاستلام الأصلي</label>
              <input id="sr-grn" class="pp-input" [(ngModel)]="newGrnNumber" placeholder="مثال: GRN-2026-042" />
            </div>
            <div class="pp-field">
              <label for="sr-reason">سبب الإرجاع</label>
              <select id="sr-reason" class="pp-input" [(ngModel)]="newReasonCode">
                @for (r of reasonOptions; track r.value) {
                  <option [value]="r.value">{{ r.label }}</option>
                }
              </select>
            </div>
            <div class="sr-note">اختيار الأصناف والكميات من إذن الاستلام لم يُربط بعد، لذلك لن يُحفظ الطلب من هذه الشاشة حتى يكتمل الربط.</div>
          </div>
          <div class="sr-foot">
            <button type="button" class="pp-btn pp-btn--primary" (click)="saveDraft()">حفظ الطلب</button>
            <button type="button" class="pp-btn pp-btn--ghost" (click)="showCreate.set(false)">إلغاء</button>
          </div>
        </div>
      </div>
    }
  `,
})
export class SupplierReturnsComponent implements OnInit {
  private readonly toast = inject(ToastService);
  private readonly inbound = inject(InboundService);

  readonly returns = signal<SupplierReturnDto[]>([]);
  readonly filter = signal<ReturnFilter>('all');
  readonly showCreate = signal(false);
  readonly busyId = signal<string | null>(null);

  newSupplierName = '';
  newGrnNumber = '';
  newReasonCode = 'FAILED_QC';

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
    this.showCreate.set(true);
  }

  saveDraft(): void {
    this.toast.show('إنشاء طلب الإرجاع من هذه الشاشة لم يُربط بعد بالسيرفر.');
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
    this.busyId.set(r.id);
    this.inbound.confirmDispatchSupplierReturn(r.id).subscribe({
      next: () => {
        this.busyId.set(null);
        this.toast.show(`تم شحن ${r.returnNumber} للمورد وخصم الرصيد من المخزون.`);
        this.load();
      },
      error: (err) => {
        this.busyId.set(null);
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
